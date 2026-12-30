import { describe, expect, it } from "vitest";
import { linhasResumoOrcamento, bdiMaterialDoContrato, resumoBdiOrcamento, valorLimiteOrcamento, valorOrcamentoComBdi } from "@/lib/bdiOrcamento";

const item = (valorTotal: number, extra: object = {}) =>
  ({ id: "1", codSco: "X", descricao: "", unidade: "UN", quantidade: 1, valorUnitario: valorTotal, valorTotal, familia: "", ...extra }) as any;

describe("BDI de materiais no orçamento", () => {
  it("usa o BDI Material do contrato, aceitando vírgula", () => {
    expect(bdiMaterialDoContrato([{ bdi: "10", bdiMaterial: "24,14" }])).toBe(24.14);
  });

  it("não usa outro BDI quando o de materiais não foi informado", () => {
    expect(bdiMaterialDoContrato([{ bdi: "10", bdiServicos: "5", bdiMaterial: "" }])).toBeUndefined();
    expect(resumoBdiOrcamento([item(100)], [], [])).toBeUndefined();
  });

  it("soma o BDI ao total dos itens", () => {
    const r = resumoBdiOrcamento([item(57922.68)], [], [{ bdiMaterial: "24,14" }]);
    expect(r).toEqual({ rotuloBdi: "BDI Material", percentual: 24.14, base: 57922.68, valorBdi: 13982.53, totalComBdi: 71905.21 });
  });

  it("deixa serviços eventuais fora da base e aceita BDI negativo", () => {
    const r = resumoBdiOrcamento([item(100), item(50, { eventualId: "e1" })], [{ valorTotal: 100 }], [{ bdiMaterial: "-10" }]);
    expect(r).toEqual({ rotuloBdi: "BDI Material", percentual: -10, base: 200, valorBdi: -20, totalComBdi: 230 });
  });

  it("lista e limite de aprovação usam o total com BDI", () => {
    const orc = { valorTotal: 57922.68, itensSco: [item(57922.68)], itensMateriais: [] };
    expect(valorOrcamentoComBdi(orc, [{ bdiMaterial: "24,14" }])).toBe(71905.21);
    expect(valorLimiteOrcamento(orc, [{ bdiMaterial: "24,14" }])).toBe(71905.21);
    expect(valorOrcamentoComBdi(orc, [{}])).toBe(57922.68);
  });

  it("limite nunca fica abaixo do total salvo quando o BDI é negativo", () => {
    const orc = { valorTotal: 100, itensSco: [item(100)], itensMateriais: [] };
    expect(valorOrcamentoComBdi(orc, [{ bdiMaterial: "-10" }])).toBe(90);
    expect(valorLimiteOrcamento(orc, [{ bdiMaterial: "-10" }])).toBe(100);
  });

  describe("modelo Jardim Botânico: mesma conta da O.S.", () => {
    const contrato = [{ bdi: -25, bdiGeral: "24,14", bdiMaterial: "24,14", bdiServicos: -25 }];
    const modelo = "Modelo_JardimBotanico";

    it("desconta 25% dos itens e aplica o BDI Geral sobre o valor já descontado", () => {
      const r = resumoBdiOrcamento([item(58978.925)], [], contrato, modelo)!;
      expect(r.desconto).toEqual({ percentual: -25, itens: 58978.93, valor: -14744.73, total: 44234.2 });
      expect(r).toMatchObject({ rotuloBdi: "BDI Geral", percentual: 24.14, base: 44234.2, valorBdi: 10678.14, totalComBdi: 54912.34 });
      expect(valorOrcamentoComBdi({ valorTotal: 58978.925, itensSco: [item(58978.925)], itensMateriais: [] }, contrato, modelo)).toBe(54912.34);
    });

    it("imprime desconto, total com desconto, BDI Geral e valor final, nessa ordem", () => {
      const linhas = linhasResumoOrcamento(resumoBdiOrcamento([item(1000)], [], contrato, modelo)!);
      expect(linhas.map(l => [l.rotulo, l.valor])).toEqual([
        ["DCL (Desconto Concedido na Licitação) (-25%):", -250],
        ["TOTAL COM DESCONTO:", 750],
        ["BDI Geral (24,14%):", 181.05],
        ["VALOR TOTAL DO ORÇAMENTO:", 931.05],
      ]);
    });

    it("outros modelos continuam com o BDI Material", () => {
      expect(resumoBdiOrcamento([item(1000)], [], contrato, "Modelo_FioCruz")?.totalComBdi).toBe(1241.4);
    });
  });
});
