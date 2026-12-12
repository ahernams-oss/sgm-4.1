import { describe, expect, it } from "vitest";
import { deveAnteciparMateriais } from "./materiaisRequisicao";

describe("antecipação de materiais em blocos de cinco páginas", () => {
  it("não antecipa nas primeiras três páginas", () => {
    for (const pagina of [1, 2, 3]) expect(deveAnteciparMateriais(pagina, 25, 10384)).toBe(false);
  });
  it("carrega mais 25 na página quatro e repete na nove", () => {
    expect(deveAnteciparMateriais(4, 25, 10384)).toBe(true);
    expect(deveAnteciparMateriais(4, 50, 10384)).toBe(false);
    expect(deveAnteciparMateriais(8, 50, 10384)).toBe(false);
    expect(deveAnteciparMateriais(9, 50, 10384)).toBe(true);
  });
  it("não carrega além do total nem ao voltar", () => {
    expect(deveAnteciparMateriais(9, 43, 43)).toBe(false);
    expect(deveAnteciparMateriais(1, 75, 10384)).toBe(false);
  });
});