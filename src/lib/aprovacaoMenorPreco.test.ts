import { describe, expect, it } from "vitest";
import { previaMenorPreco } from "./aprovacaoMenorPreco";
import { temPermissao, temPermissaoNoModulo } from "./permissoes";

const req = {
  numero: 12, centroCusto: "cc1", centroCustoNome: "Hospital",
  itens: [{ id: "a", descricao: "Cabo", quantidade: 10 }, { id: "b", descricao: "Tomada", quantidade: 2 }],
};
const proposta = (id: string, a: number, b: number, naoTemB = false) => ({
  fornecedorId: id, fornecedorNome: `Fornecedor ${id}`,
  itens: [{ itemId: "a", precoUnitario: a }, { itemId: "b", precoUnitario: b, naoTem: naoTemB }],
});

describe("menor preço por item", () => {
  it("escolhe o fornecedor mais barato de cada item e soma por fornecedor", () => {
    const p = previaMenorPreco({ requisicaoNumero: 12, propostas: [proposta("x", 5, 30), proposta("y", 4, 40)] }, req);
    expect(p.itens.map(i => [i.itemId, i.fornecedorId, i.total])).toEqual([["a", "y", 40], ["b", "x", 60]]);
    expect(p.totalCotacao).toBe(100);
    expect(p.porFornecedor).toEqual([
      { fornecedorId: "y", fornecedorNome: "Fornecedor y", total: 40, qtdItens: 1 },
      { fornecedorId: "x", fornecedorNome: "Fornecedor x", total: 60, qtdItens: 1 },
    ]);
    expect(p.possivel).toBe(true);
  });

  it("item que ninguém oferta fica fora e não impede aprovar os demais", () => {
    const parcial = previaMenorPreco({ requisicaoNumero: 12, propostas: [proposta("x", 5, 1, true), proposta("y", 6, 40)] }, req);
    expect(parcial.itens[1]?.fornecedorId).toBe("y");
    expect(parcial).toMatchObject({ possivel: true, semOferta: 0 });
    const semOferta = previaMenorPreco({ requisicaoNumero: 12, propostas: [proposta("x", 5, 0, true)] }, req);
    expect(semOferta).toMatchObject({ possivel: true, semOferta: 1, totalCotacao: 50 });
    expect(semOferta.porFornecedor).toEqual([{ fornecedorId: "x", fornecedorNome: "Fornecedor x", total: 50, qtdItens: 1 }]);
    const nada = previaMenorPreco({ requisicaoNumero: 12, propostas: [] }, req);
    expect(nada).toMatchObject({ possivel: false, motivo: "Nenhum item tem preço ofertado" });
  });

  it("sem a requisição não permite aprovar", () => {
    expect(previaMenorPreco({ requisicaoNumero: 7, propostas: [] }, undefined)).toMatchObject({ possivel: false, reqNumero: 7, motivo: "RCS não encontrada" });
  });
});

describe("Aprovação SMART exige autorização no perfil", () => {
  it("nem o acesso total abre a tela sem a opção marcada", () => {
    expect(temPermissaoNoModulo(true, {}, "aprovacao_smart", "Diretor Geral Lasant")).toBe(false);
    expect(temPermissaoNoModulo(false, { cotacoes: true, "cotacoes.status.finalizada": true }, "aprovacao_smart")).toBe(false);
    expect(temPermissaoNoModulo(true, { "aprovacao_smart.aprovar": true }, "aprovacao_smart", "Diretor Geral Lasant")).toBe(true);
    expect(temPermissao(false, { "aprovacao_smart.aprovar": true }, "aprovacao_smart.aprovar")).toBe(true);
  });
});
