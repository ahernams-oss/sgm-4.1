import { describe, expect, it } from "vitest";
import { calcularRankingFuncionarios, pontosPorComplexidade } from "./rankingFuncionariosOs";

const prof = (id: string, nome: string) => ({ funcionarioId: id, nome, cargo: "Eletricista" });
const ordens = [
  { situacao: "Validada", complexidade: "Alta", profissionais: [prof("a", "Ana")] },
  { situacao: "Aberta", complexidade: "Baixa", profissionais: [prof("b", "Bruno"), prof("a", "Ana")] },
  { situacao: "Executada", complexidade: "Baixa", profissionais: [prof("b", "Bruno")] },
  { situacao: "Aberta", complexidade: "", profissionais: [prof("b", "Bruno")] },
  { situacao: "Aberta", complexidade: "Média", profissionais: [] },
];

describe("ranking de funcionários por OS", () => {
  it("pontua Baixa = 1, Média = 3 e Alta = 5", () => {
    expect(pontosPorComplexidade("Baixa").pontos).toBe(1);
    expect(pontosPorComplexidade("Média").pontos).toBe(3);
    expect(pontosPorComplexidade("Alta").pontos).toBe(5);
    expect(pontosPorComplexidade(undefined).pontos).toBe(1);
  });

  it("por pontos coloca na frente quem somou mais pontos", () => {
    const r = calcularRankingFuncionarios(ordens, "pontos");
    expect(r.map((l) => [l.nome, l.pontos])).toEqual([["Ana", 6], ["Bruno", 3]]);
    expect(r[0]).toMatchObject({ alta: 1, baixa: 1, media: 0, total: 2, concluidas: 1, abertas: 1 });
  });

  it("por quantidade coloca na frente quem tem mais OS", () => {
    const r = calcularRankingFuncionarios(ordens, "quantidade");
    expect(r.map((l) => [l.nome, l.total])).toEqual([["Bruno", 3], ["Ana", 2]]);
  });
});
