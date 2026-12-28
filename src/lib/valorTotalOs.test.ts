import { describe, expect, it } from "vitest";
import { bdiEventuaisDoContrato, resumoValoresOs, somaValorTotalFiltrado } from "./valorTotalOs";

describe("valores da O.S. com serviços eventuais", () => {
  it("soma os eventuais ao total, com o BDI de serviços do contrato", () => {
    const r = resumoValoresOs({
      materiais: [{ valorTotal: 50 }], materiaisEstoque: [{ valorTotal: 22.66 }],
      servicosEventuais: [{ valorTotal: 1000 }], bdi: "25",
    }, bdiEventuaisDoContrato([{ bdiServicos: "10,8" }], 25));
    expect(r.itens).toBeCloseTo(72.66);
    expect(r.valorBdi).toBeCloseTo(18.165);
    expect(r.eventuais).toBe(1000);
    expect(r.valorBdiEventuais).toBeCloseTo(108);
    expect(r.total).toBeCloseTo(72.66 + 18.165 + 1108);
  });
  it("BDI de serviços zerado no contrato não acrescenta BDI aos eventuais", () => {
    expect(bdiEventuaisDoContrato([{ bdiServicos: "0" }], 24.14)).toBe(0);
  });
  it("sem BDI de serviços, usa o BDI geral da O.S.", () => {
    expect(bdiEventuaisDoContrato([{ bdiServicos: "" }], "25")).toBe(25);
    expect(resumoValoresOs({ servicosEventuais: [{ valorTotal: 100 }], bdi: 25 }).total).toBe(125);
  });
  it("sem eventuais, o total continua itens + BDI", () => {
    expect(resumoValoresOs({ materiais: [{ valorTotal: 72.66 }], bdi: 25 }).total).toBeCloseTo(90.825);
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
