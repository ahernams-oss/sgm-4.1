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
  it("separa m2, kg e h em blocos com quantidade decrescente dentro de cada unidade", () => {
    const ordem = os("3", "A", []);
    ordem.materiais = [
      { codigo: "MAT01", descricao: "Piso", unidade: "m2", quantidade: 2 },
      { codigo: "MAT02", descricao: "Revestimento", unidade: "M²", quantidade: 20 },
      { codigo: "MAT03", descricao: "Argamassa", unidade: "Kg", quantidade: 3 },
      { codigo: "MAT04", descricao: "Cimento", unidade: " kg ", quantidade: 30 },
      { codigo: "AD01", descricao: "Serviço A", unidade: "h", quantidade: 4 },
      { codigo: "AD02", descricao: "Serviço B", unidade: "H", quantidade: 40 },
    ];
    expect(rankingMateriais([ordem], "unidade").map(x => [x.grupo, x.codigo, x.quantidade])).toEqual([
      ["h", "AD02", 40], ["h", "AD01", 4],
      ["kg", "MAT04", 30], ["kg", "MAT03", 3],
      ["m2", "MAT02", 20], ["m2", "MAT01", 2],
    ]);
  });
  it("não soma unidades diferentes do mesmo código e inclui estoque e unidades ausentes", () => {
    const ordem = os("4", "A", []);
    ordem.materiais = [{ codigo: "MAT01", unidade: "m2", quantidade: 5, valorTotal: 10 }];
    ordem.materiaisEstoque = [
      { codigo: "MAT01", unidade: "kg", quantidade: 8, valorTotal: 16 },
      { codigo: "MAT01", unidade: "M²", quantidade: 2, valorTotal: 4 },
      { codigo: "MAT02", unidade: "", quantidade: 1, valorTotal: 3 },
    ];
    expect(rankingMateriais([ordem], "unidade").map(x => [x.grupo, x.quantidade, x.valor, x.ordens])).toEqual([
      ["kg", 8, 16, 1], ["m2", 7, 14, 1], ["SEM UNIDADE", 1, 3, 1],
    ]);
  });
});
