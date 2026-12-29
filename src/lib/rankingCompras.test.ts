import { describe, expect, it } from "vitest";
import { rankingItens, type LinhaItemCompra } from "./rankingCompras";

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
