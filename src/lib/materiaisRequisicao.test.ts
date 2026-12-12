import { describe, expect, it } from "vitest";
import { chaveBuscaMateriais, deveAnteciparMateriais } from "./materiaisRequisicao";

describe("antecipação de materiais em blocos de vinte páginas", () => {
  it("não antecipa nas primeiras dezoito páginas", () => {
    for (const pagina of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]) {
      expect(deveAnteciparMateriais(pagina, 100, 10384)).toBe(false);
    }
  });
  it("carrega mais 100 na página dezenove e repete na trinta e nove", () => {
    expect(deveAnteciparMateriais(19, 100, 10384)).toBe(true);
    expect(deveAnteciparMateriais(19, 200, 10384)).toBe(false);
    expect(deveAnteciparMateriais(38, 200, 10384)).toBe(false);
    expect(deveAnteciparMateriais(39, 200, 10384)).toBe(true);
  });
  it("não carrega além do total nem ao voltar", () => {
    expect(deveAnteciparMateriais(19, 87, 87)).toBe(false);
    expect(deveAnteciparMateriais(1, 150, 10384)).toBe(false);
  });
});
it("reutiliza buscas equivalentes sem alterar códigos ou termos", () => {
  expect(chaveBuscaMateriais("  ÁÇO   INOX ")).toBe("aco inox");
  expect(chaveBuscaMateriais("aco inox")).toBe(chaveBuscaMateriais("ÁÇO INOX"));
  expect(chaveBuscaMateriais("07.08.02.002048")).toBe("07.08.02.002048");
});
