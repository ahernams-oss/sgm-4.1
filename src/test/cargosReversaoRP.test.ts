import { describe, it, expect } from "vitest";
import { podeReverterCancelarRP } from "@/lib/cargosReversaoRP";
describe("podeReverterCancelarRP", () => {
  it("permite os três cargos", () => {
    for (const c of ["Diretor Geral Lasant", "COORDENADOR ADMINISTRATIVO", "Coordenador Administrativo Lasant", "Gerente Executivo Lasant"]) expect(podeReverterCancelarRP(c)).toBe(true);
  });
  it("nega outros cargos", () => {
    for (const c of ["Coordenador Operacional", "Gerente de RH", "", null]) expect(podeReverterCancelarRP(c)).toBe(false);
  });
});
