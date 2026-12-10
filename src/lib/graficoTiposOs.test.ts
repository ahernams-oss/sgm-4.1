import { describe, expect, it } from "vitest";
import { quantidadesPorTipoOs } from "./graficoTiposOs";

describe("quantidadesPorTipoOs", () => {
  it("conta Preventivas, Corretivas e cada outro tipo registrado, independentemente do valor", () => {
    const tipos = ["Preventiva", "Corretiva", "Preventiva", "Preditiva", "Inspeção"];
    const resultado = quantidadesPorTipoOs(tipos.map(descricao => ({ tipoOs: { descricao } })));
    expect(resultado).toEqual([
      { nome: "Preventiva", qtd: 2, percentual: 40 },
      { nome: "Corretiva", qtd: 1, percentual: 20 },
      { nome: "Inspeção", qtd: 1, percentual: 20 },
      { nome: "Preditiva", qtd: 1, percentual: 20 },
    ]);
    expect(resultado.reduce((soma, tipo) => soma + tipo.qtd, 0)).toBe(5);
  });

  it("reúne diferenças de caixa, espaços e acentos sem modificar o tipo original", () => {
    const ordens = [{ tipoOs: { descricao: " Inspeção " } }, { tipoOs: { descricao: "INSPECAO" } }];
    expect(quantidadesPorTipoOs(ordens)).toEqual([{ nome: "Inspeção", qtd: 2, percentual: 100 }]);
    expect(ordens[0]?.tipoOs.descricao).toBe(" Inspeção ");
  });

  it("preserva siglas e conta O.S. sem tipo para não perder registros", () => {
    expect(quantidadesPorTipoOs([{ tipoOs: { descricao: " ", sigla: "X" } }, {}, { tipoOs: null }]))
      .toEqual([
        { nome: "Sem tipo informado", qtd: 2, percentual: 200 / 3 },
        { nome: "X", qtd: 1, percentual: 100 / 3 },
      ]);
  });

  it("não inventa tipos quando não há ordens", () => {
    expect(quantidadesPorTipoOs([])).toEqual([]);
  });
});