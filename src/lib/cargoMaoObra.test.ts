import { describe, expect, it } from "vitest";
import { cargoDoItemMaoObra, mapaCargoPorNome } from "./cargoMaoObra";

const cargos = [{ id: "1", nome: "Eletricista" }, { id: "2", nome: "Pedreiro" }];

describe("cargo do item de mão de obra", () => {
  it("encontra o cargo pelo nome, ignorando acento, caixa e espaços", () => {
    const mapa = mapaCargoPorNome([{ nome: "José  da Silva", cargoId: "1", status: "Ativo" }], cargos);
    expect(cargoDoItemMaoObra(mapa, "JOSE DA SILVA ")).toBe("Eletricista");
  });
  it("fica em branco sem funcionário ou sem cargo cadastrado", () => {
    const mapa = mapaCargoPorNome([{ nome: "Ana Lima", cargoId: "", status: "Ativo" }], cargos);
    expect(cargoDoItemMaoObra(mapa, "ANA LIMA")).toBe("");
    expect(cargoDoItemMaoObra(mapa, "OUTRO NOME")).toBe("");
  });
  it("homônimos: prefere quem não está inativo e não escolhe entre cargos diferentes", () => {
    const a = mapaCargoPorNome([
      { nome: "Joao Souza", cargoId: "1", status: "Inativo" },
      { nome: "Joao Souza", cargoId: "2", status: "Ativo" },
    ], cargos);
    expect(cargoDoItemMaoObra(a, "JOAO SOUZA")).toBe("Pedreiro");
    const b = mapaCargoPorNome([
      { nome: "Joao Souza", cargoId: "1", status: "Ativo" },
      { nome: "Joao Souza", cargoId: "2", status: "Ativo" },
    ], cargos);
    expect(cargoDoItemMaoObra(b, "JOAO SOUZA")).toBe("");
  });
});
