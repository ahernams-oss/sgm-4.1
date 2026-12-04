import { describe, it, expect } from "vitest";
import { rankingMateriais, categoriaMaterial } from "./relatorioMateriaisOs";

const os = (id: string, local: string, mats: [string, number][]) => ({
  id, localDescricao: local, setorDescricao: "S", materiaisEstoque: [],
  materiais: mats.map(([codigo, quantidade]) => ({ codigo, descricao: codigo, quantidade, valorTotal: 1 })),
}) as any;

describe("rankingMateriais", () => {
  const ordens = [os("1", "A", [["MAT01", 2], ["AD02", 5]]), os("2", "B", [["MAT01", 4]])];
  it("ordena do mais utilizado para o menos utilizado", () => {
    const r = rankingMateriais(ordens, "geral");
    expect(r.map(x => [x.codigo, x.quantidade, x.ordens])).toEqual([["MAT01", 6, 2], ["AD02", 5, 1]]);
  });
  it("agrupa por categoria do prefixo do código", () => {
    expect(categoriaMaterial("it 123")).toBe("IT");
    expect(rankingMateriais(ordens, "categoria").map(x => x.grupo)).toEqual(["MAT", "AD"]);
  });
  it("agrupa por local", () => {
    expect(rankingMateriais(ordens, "local").map(x => [x.grupo, x.quantidade])).toEqual([["A", 5], ["A", 2], ["B", 4]]);
  });
});
