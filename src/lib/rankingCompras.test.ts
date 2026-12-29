import { describe, expect, it } from "vitest";
import { rankingItens, totaisPorGrupo, type LinhaItemCompra } from "./rankingCompras";

const l = (pedidoId: string, descricao: string, quantidade: number, valor: number, codigo = "-"): LinhaItemCompra =>
  ({ pedidoId, codigo, descricao, unidade: "UN", tipo: "Material", quantidade, valor });

describe("rankingItens", () => {
  const linhas = [
    l("p1", "GÁS REFRIGERANTE R32 BOTIJA", 3, 2547),
    l("p2", "gas refrigerante r32  botija", 3, 2547, "M-10"),
    l("p3", "ÓLEO DIESEL", 200, 3380),
    l("p3", "IMPRESSORA", 1, 3012),
  ];

  it("junta o mesmo item e ordena pelo valor", () => {
    const r = rankingItens(linhas, "valor");
    expect(r.map((x) => [x.posicao, x.descricao, x.valor, x.pedidos])).toEqual([
      [1, "GÁS REFRIGERANTE R32 BOTIJA", 5094, 2],
      [2, "ÓLEO DIESEL", 3380, 1],
      [3, "IMPRESSORA", 3012, 1],
    ]);
    expect(r[0]!.codigo).toBe("M-10");
    expect(r.reduce((s, x) => s + x.percentual, 0)).toBeCloseTo(100);
  });

  it("ordena pela quantidade quando pedido", () => {
    expect(rankingItens(linhas, "quantidade").map((x) => x.descricao)).toEqual([
      "ÓLEO DIESEL", "GÁS REFRIGERANTE R32 BOTIJA", "IMPRESSORA",
    ]);
  });
});

describe("totaisPorGrupo", () => {
  const g = (pedidoId: string, descricao: string, valor: number, grupo?: string, subgrupo?: string): LinhaItemCompra =>
    ({ ...l(pedidoId, descricao, 1, valor), grupo, subgrupo });

  it("soma por grupo e subgrupo e aponta o item mais comprado de cada um", () => {
    const r = totaisPorGrupo([
      g("p1", "CABO PP", 100, "10 - ELÉTRICA", "10.01 - CABOS"),
      g("p2", "CABO PP", 150, "10 - ELÉTRICA", "10.01 - CABOS"),
      g("p2", "DISJUNTOR", 200, "10 - ELÉTRICA", "10.02 - PROTEÇÃO"),
      g("p3", "TINTA", 50, "07 - PINTURA", "07.01 - TINTAS"),
      g("p3", "AVULSO", 500),
    ]);
    expect(r.map((x) => [x.nome, x.valor, x.itens, x.pedidos, x.maisComprado?.descricao])).toEqual([
      ["Sem grupo", 500, 1, 1, "AVULSO"],
      ["10 - ELÉTRICA", 450, 2, 2, "CABO PP"],
      ["07 - PINTURA", 50, 1, 1, "TINTA"],
    ]);
    expect(r[1]!.subgrupos.map((x) => [x.nome, x.valor, x.maisComprado?.descricao])).toEqual([
      ["10.01 - CABOS", 250, "CABO PP"],
      ["10.02 - PROTEÇÃO", 200, "DISJUNTOR"],
    ]);
    expect(r[1]!.percentual).toBeCloseTo(45);
  });
});
