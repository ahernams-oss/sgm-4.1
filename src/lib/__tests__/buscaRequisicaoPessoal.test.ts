import { describe, expect, it } from "vitest";
import { filtrarRequisicoesPessoal } from "@/lib/buscaRequisicaoPessoal";

const itens = [
  { numero: 12, dataCriacao: "03/11/2026", unidade: "Jardim Botânico", cargoNome: "AUXILIAR ADMINISTRATIVO", solicitante: "João Araújo", aprovadoPor: "Maria", status: "Aprovada" },
  { numero: 112, dataCriacao: "05/11/2026", unidade: "UPA Tijuca", cargoNome: "Eletricista", solicitante: "Ana", status: "Pendente" },
  { numero: 7, dataCriacao: "12/10/2026", unidade: "Sede", cargoNome: "Pedreiro", solicitante: "Carlos", status: "Concluída" },
];
const numeros = (busca: string) => filtrarRequisicoesPessoal(itens, busca).map((r) => r.numero);

describe("pesquisa livre da requisição de pessoal", () => {
  it("encontra a requisição pelo número digitado", () => {
    expect(numeros("112")).toEqual([112]);
    expect(numeros("7")).toContain(7);
  });

  it("aceita o número com #, RP ou zeros à esquerda e traz só o número exato", () => {
    expect(numeros("#12")).toEqual([12]);
    expect(numeros("RP-12")).toEqual([12]);
    expect(numeros("rp 12")).toEqual([12]);
    expect(numeros("#0012")).toEqual([12]);
  });

  it("ignora acentos e maiúsculas e exige todos os termos", () => {
    expect(numeros("botanico aux adm")).toEqual([12]);
    expect(numeros("botanico eletricista")).toEqual([]);
  });

  it("pesquisa também solicitante, aprovador e status", () => {
    expect(numeros("araujo")).toEqual([12]);
    expect(numeros("maria")).toEqual([12]);
    expect(numeros("concluida")).toEqual([7]);
  });

  it("devolve tudo quando a pesquisa está vazia", () => {
    expect(numeros("   ")).toEqual([12, 112, 7]);
  });
});
