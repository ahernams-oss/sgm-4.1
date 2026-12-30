import { describe, expect, it } from "vitest";
import { bdiEventuaisDoContrato, resumoValoresOs, somaValorTotalFiltrado } from "./valorTotalOs";
import { totalGruposComBdiGeral } from "./valorTotalOs";

describe("valores da O.S. com serviços eventuais", () => {
  it("soma os eventuais ao total, com o BDI de serviços do contrato", () => {
    const r = resumoValoresOs({
      materiais: [{ valorTotal: 50 }], materiaisEstoque: [{ valorTotal: 22.66 }],
      servicosEventuais: [{ valorTotal: 1000 }], bdi: "25",
    }, bdiEventuaisDoContrato([{ bdiServicos: "10,8" }], 25));
    expect(r.itens).toBeCloseTo(72.66);
    expect(r.valorBdi).toBeCloseTo(12.5 + 5.66);
    expect(r.eventuais).toBe(1000);
    expect(r.valorBdiEventuais).toBeCloseTo(108);
    expect(r.total).toBeCloseTo(72.66 + 18.16 + 1108);
  });
  it("BDI de serviços zerado no contrato não acrescenta BDI aos eventuais", () => {
    expect(bdiEventuaisDoContrato([{ bdiServicos: "0" }], 24.14)).toBe(0);
  });
  it("sem BDI de serviços, usa o BDI geral da O.S.", () => {
    expect(bdiEventuaisDoContrato([{ bdiServicos: "" }], "25")).toBe(25);
    expect(resumoValoresOs({ servicosEventuais: [{ valorTotal: 100 }], bdi: 25 }).total).toBe(125);
  });
  it("sem eventuais, o total continua itens + BDI", () => {
    expect(resumoValoresOs({ materiais: [{ valorTotal: 72.66 }], bdi: 25 }).total).toBeCloseTo(90.82);
  });
});

describe("valor total da barra de O.S. filtradas", () => {
  it("não soma as ordens canceladas", () => {
    const ordens = [
      { situacao: "Aberta", v: 100 },
      { situacao: "Cancelada", v: 229.11 },
      { situacao: "Validada", v: 50 },
    ];
    expect(somaValorTotalFiltrado(ordens, (o) => o.v)).toBe(150);
  });
});

describe("tela, faturamento e impressão mostram o mesmo total", () => {
  it("total da O.S. = itens menos o desconto já arredondado", async () => {
    const { calcularValorTotalOS } = await import("./faturamentoClientes");
    const os = { materiais: [{ valorTotal: 14125.86 }], materiaisEstoque: [], bdi: -25 };
    expect(resumoValoresOs(os)).toMatchObject({ itens: 14125.86, valorBdi: -3531.46, total: 10594.4 });
    expect(calcularValorTotalOS(os as never)).toBe(10594.4);
  });
});

describe("parcelasImpressasBdi", () => {
  it("total = itens menos o desconto já arredondado (exemplo do cliente)", async () => {
    const { parcelasImpressasBdi } = await import("./valorTotalOs");
    expect(parcelasImpressasBdi(14125.86, -25)).toEqual({ subtotal: 14125.86, valorBdi: -3531.46, total: 10594.4 });
  });
  it("fecha a conta impressa da O.S. 04-2026 do Jardim Botânico", async () => {
    const { parcelasImpressasBdi, somaImpressa } = await import("./valorTotalOs");
    const p = parcelasImpressasBdi(30 * 87.77 + 45 * 10, -25);
    expect(p).toEqual({ subtotal: 3083.1, valorBdi: -770.78, total: 2312.32 });
    expect(somaImpressa(p.subtotal, p.valorBdi)).toBe(p.total);
    expect(parcelasImpressasBdi(989.99, 24.14)).toEqual({ subtotal: 989.99, valorBdi: 238.98, total: 1228.97 });
    expect(somaImpressa(2312.33, 0.1, 0.2)).toBe(2312.63);
  });
  it("meio centavo exato fica no centavo par; o resto arredonda normalmente", async () => {
    const { centavosDesconto } = await import("./valorTotalOs");
    expect(centavosDesconto(3531.465)).toBe(3531.46);
    expect(centavosDesconto(770.775)).toBe(770.78);
    expect(centavosDesconto(-0.125)).toBe(-0.12);
    expect(centavosDesconto(10.126)).toBe(10.13);
    expect(centavosDesconto(10.124)).toBe(10.12);
  });
});

describe("totalGruposComBdiGeral", () => {
  it("soma G1, G2 e G3 e acrescenta o BDI Geral do contrato, com o BDI arredondado antes", () => {
    expect(totalGruposComBdiGeral([2312.32, 0, 0], [{ bdiGeral: "24,14" }])).toMatchObject({ bdiGeral: 24.14, subtotal: 2312.32, valorBdi: 558.19, total: 2870.51 });
    expect(totalGruposComBdiGeral([100, 50, 25], [{ bdiGeral: "10" }]).total).toBe(192.5);
  });
  it("sem BDI Geral no contrato, a barra repete a soma dos grupos", () => {
    expect(totalGruposComBdiGeral([100, 50], [{ bdiGeral: "" }])).toMatchObject({ bdiGeral: 0, total: 150 });
    expect(totalGruposComBdiGeral([100], undefined).total).toBe(100);
  });
});
