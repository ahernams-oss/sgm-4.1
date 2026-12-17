import { describe, expect, it } from "vitest";
import { dadosProrrogacaoTitulo, podeProrrogarTitulo } from "../prorrogacaoTitulo";

describe("prorrogação do título", () => {
  it("permite títulos abertos e parciais com autorização de edição", () => {
    expect(podeProrrogarTitulo("aberta", true)).toBe(true);
    expect(podeProrrogarTitulo("parcial", true)).toBe(true);
    expect(podeProrrogarTitulo("aberta", false)).toBe(false);
    expect(podeProrrogarTitulo("paga", true)).toBe(false);
    expect(podeProrrogarTitulo("cancelada", true)).toBe(false);
  });
  it("altera apenas vencimento e observação, preservando o histórico", () => {
    const dados = dadosProrrogacaoTitulo({ status: "aberta", data_vencimento: "2026-12-17", observacao: "Original" }, "2027-01-10", "supervisor", "Acordo com fornecedor");
    expect(Object.keys(dados).sort()).toEqual(["data_vencimento", "observacao"]);
    expect(dados.data_vencimento).toBe("2027-01-10");
    expect(dados.observacao).toContain("Original\n[PRORROGAÇÃO");
    expect(dados.observacao).toContain("17/12/2026 → 10/01/2027; autorizado por supervisor");
    expect(dados.observacao).toContain("Acordo com fornecedor");
  });
  it.each(["2026-12-16", "2026-12-17", "", "2027-02-30"])("rejeita data anterior, igual ou inválida: %s", (data) => {
    expect(() => dadosProrrogacaoTitulo({ status: "aberta", data_vencimento: "2026-12-17" }, data, "", "")).toThrow();
  });
  it.each(["paga", "cancelada"])("não prorroga título %s", (status) => {
    expect(() => dadosProrrogacaoTitulo({ status, data_vencimento: "2026-12-17" }, "2027-01-10", "", "")).toThrow();
  });
});