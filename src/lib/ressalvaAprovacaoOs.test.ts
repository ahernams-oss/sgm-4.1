import { describe, expect, it } from "vitest";
import { podeEditarRessalvaOs, ressalvaOsParaSalvar } from "./ressalvaAprovacaoOs";

describe("edição da ressalva da aprovação na O.S.", () => {
  it("permite ao Diretor Geral Lasant editar e apagar a ressalva", () => {
    expect(podeEditarRessalvaOs("Diretor Geral Lasant")).toBe(true);
    expect(ressalvaOsParaSalvar("Diretor Geral Lasant", "Nova ressalva")).toEqual({ ressalva_aprovacao: "Nova ressalva" });
    expect(ressalvaOsParaSalvar("Diretor Geral Lasant", "")).toEqual({ ressalva_aprovacao: "" });
  });

  for (const cargo of ["Fiscal", "Gerente Executivo Lasant", "Coordenador Técnico Lasant", "Coordenador Administrativo Lasant", "Diretor Geral", null, undefined]) {
    it(`mantém somente leitura e não envia o campo para ${cargo ?? "cargo ausente"}`, () => {
      expect(podeEditarRessalvaOs(cargo)).toBe(false);
      expect(ressalvaOsParaSalvar(cargo, "Texto antigo")).not.toHaveProperty("ressalva_aprovacao");
    });
  }
});