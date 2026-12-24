import { describe, expect, it } from "vitest";
import { cargosDisponiveis } from "./cargosDisponiveis";

const cargos = [
  { id: "a", nome: "Eletricista", ativo: true },
  { id: "b", nome: "Pintor", ativo: false },
  { id: "c", nome: "Antigo sem marcação" },
];

describe("cargosDisponiveis", () => {
  it("cargo desabilitado fica indisponível na lista", () => {
    expect(cargosDisponiveis(cargos).map((c) => c.id)).toEqual(["a", "c"]);
  });

  it("mantém o cargo desabilitado já gravado na requisição em edição", () => {
    expect(cargosDisponiveis(cargos, "b").map((c) => c.id)).toEqual(["a", "b", "c"]);
  });
});
