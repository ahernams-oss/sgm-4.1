import { describe, expect, it } from "vitest";
import { chaveBuscaMateriais, deveAnteciparMateriais } from "./materiaisRequisicao";

describe("antecipação de materiais em blocos de dez páginas", () => {
  it("não antecipa nas primeiras oito páginas", () => {
    for (const pagina of [1, 2, 3, 4, 5, 6, 7, 8]) expect(deveAnteciparMateriais(pagina, 50, 10384)).toBe(false);
  });
  it("carrega mais 50 na página nove e repete na dezenove", () => {
    expect(deveAnteciparMateriais(9, 50, 10384)).toBe(true);
    expect(deveAnteciparMateriais(9, 100, 10384)).toBe(false);
    expect(deveAnteciparMateriais(18, 100, 10384)).toBe(false);
    expect(deveAnteciparMateriais(19, 100, 10384)).toBe(true);
  });
  it("não carrega além do total nem ao voltar", () => {
    expect(deveAnteciparMateriais(9, 43, 43)).toBe(false);
    expect(deveAnteciparMateriais(1, 75, 10384)).toBe(false);
  });
});
it("reutiliza buscas equivalentes sem alterar códigos ou termos", () => {
  expect(chaveBuscaMateriais("  ÁÇO   INOX ")).toBe("aco inox");
  expect(chaveBuscaMateriais("aco inox")).toBe(chaveBuscaMateriais("ÁÇO INOX"));
  expect(chaveBuscaMateriais("07.08.02.002048")).toBe("07.08.02.002048");
});