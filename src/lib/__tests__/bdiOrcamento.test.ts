import { describe, expect, it } from "vitest";
import { bdiMaterialDoContrato, resumoBdiOrcamento, valorLimiteOrcamento, valorOrcamentoComBdi } from "@/lib/bdiOrcamento";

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
    expect(r).toEqual({ percentual: 24.14, base: 57922.68, valorBdi: 13982.53, totalComBdi: 71905.21 });
  });

  it("deixa serviços eventuais fora da base e aceita BDI negativo", () => {
    const r = resumoBdiOrcamento([item(100), item(50, { eventualId: "e1" })], [{ valorTotal: 100 }], [{ bdiMaterial: "-10" }]);
    expect(r).toEqual({ percentual: -10, base: 200, valorBdi: -20, totalComBdi: 230 });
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
});
