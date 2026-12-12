import { describe, expect, it } from "vitest";
import { fabricantesParaRequisicao } from "./fabricantesRequisicao";

const fabricantes = [{ id: "a", nome: "Zeta" }, { id: "b", nome: "Alfa" }, { id: "c", nome: "Beta" }];
const vinculos = [
  { grupo_id: "grupo", fabricante_id: "a" },
  { grupo_id: "grupo", fabricante_id: "c" },
  { grupo_id: "outro", fabricante_id: "b" },
];

describe("fabricantes na requisição", () => {
  it("mostra somente os fabricantes associados ao grupo do material", () => {
    expect(fabricantesParaRequisicao(fabricantes, vinculos, "grupo").map(f => f.id)).toEqual(["c", "a"]);
  });
  it("mostra todos quando o material não possui associação", () => {
    expect(fabricantesParaRequisicao(fabricantes, vinculos, "sem-vinculos").map(f => f.id)).toEqual(["b", "c", "a"]);
  });
  it("mostra todos quando não há material com grupo selecionado", () => {
    expect(fabricantesParaRequisicao(fabricantes, vinculos, "").map(f => f.id)).toEqual(["b", "c", "a"]);
  });
  it("não libera fabricantes alheios quando o associado está ausente do catálogo", () => {
    expect(fabricantesParaRequisicao(fabricantes, [{ grupo_id: "grupo", fabricante_id: "ausente" }], "grupo")).toEqual([]);
  });
});