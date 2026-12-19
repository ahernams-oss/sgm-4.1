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

  it("item marcado como Não tem não concorre e bloqueia quando ninguém oferta", () => {
    const parcial = previaMenorPreco({ requisicaoNumero: 12, propostas: [proposta("x", 5, 1, true), proposta("y", 6, 40)] }, req);
    expect(parcial.itens[1]?.fornecedorId).toBe("y");
    expect(parcial.possivel).toBe(true);
    const semOferta = previaMenorPreco({ requisicaoNumero: 12, propostas: [proposta("x", 5, 0, true)] }, req);
    expect(semOferta.possivel).toBe(false);
    expect(semOferta.motivo).toBe("Nem todos os itens têm preço ofertado");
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
