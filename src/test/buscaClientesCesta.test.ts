import { describe, expect, it } from "vitest";
import { filtrarOpcoesBusca } from "@/components/BuscaSelect";
import { opcoesClientesCesta } from "@/lib/cestaNatal";

const cadastros = [
  { id: "fornecedor", tipo: "Fornecedor" as const, nome: "2790 Material de Construção", codigo: 900 },
  { id: "mgi", tipo: "Cliente" as const, nome: "Ministério da Gestão e da Inovação", nomeFantasia: "MGI", codigo: 56, cnpj: "00.394.460/0001-40" },
  { id: "jb", tipo: "Cliente" as const, nome: "Jardim Botânico", codigo: 10 },
];

describe("Seleção de cliente da campanha", () => {
  it("lista somente clientes, ordenados, e mantém a opção de todos", () => {
    const opcoes = opcoesClientesCesta(cadastros);
    expect(opcoes.map(opcao => opcao.id)).toEqual(["", "jb", "mgi"]);
    expect(opcoes.some(opcao => opcao.id === "fornecedor")).toBe(false);
    expect(opcoes[2]?.descricao).toBe("56 — Ministério da Gestão e da Inovação");
  });

  it("busca por código, nome fantasia e CNPJ sem depender de acentos", () => {
    const opcoes = opcoesClientesCesta(cadastros);
    expect(filtrarOpcoesBusca(opcoes, "56").map(opcao => opcao.id)).toEqual(["mgi"]);
    expect(filtrarOpcoesBusca(opcoes, "mgi").map(opcao => opcao.id)).toEqual(["mgi"]);
    expect(filtrarOpcoesBusca(opcoes, "00394460000140").map(opcao => opcao.id)).toEqual(["mgi"]);
    expect(filtrarOpcoesBusca(opcoes, "00.394.460").map(opcao => opcao.id)).toEqual(["mgi"]);
    expect(filtrarOpcoesBusca(opcoes, "ministerio inovacao").map(opcao => opcao.id)).toEqual(["mgi"]);
  });

  it("aceita vários termos em qualquer ordem e não elimina opções com busca vazia", () => {
    const opcoes = opcoesClientesCesta(cadastros);
    expect(filtrarOpcoesBusca(opcoes, "inovacao 56").map(opcao => opcao.id)).toEqual(["mgi"]);
    expect(filtrarOpcoesBusca(opcoes, "")).toHaveLength(3);
  });
});
