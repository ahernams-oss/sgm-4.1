import { describe, expect, it } from "vitest";
import { mensagemSolicitacaoPromocao } from "./avisoPromocao";

describe("mensagemSolicitacaoPromocao", () => {
  it("traz funcionário, cargos, salários, data brasileira, solicitante e justificativa", () => {
    const msg = mensagemSolicitacaoPromocao({
      funcionario: "Maria Souza", cliente: "Hospital X", cargoAtual: "Auxiliar", cargoNovo: "Técnico",
      salarioAtual: "2000.00", salarioNovo: "2500.50", dataPromocao: "2026-12-23",
      justificativa: " Bom desempenho ", solicitante: "Anselmo",
    });
    expect(msg).toContain("SOLICITAÇÃO DE PROMOÇÃO DE FUNCIONÁRIO");
    expect(msg).toContain("Funcionário: Maria Souza");
    expect(msg).toContain("Cliente: Hospital X");
    expect(msg).toContain("Cargo atual: Auxiliar");
    expect(msg).toContain("Novo cargo: Técnico");
    expect(msg).toMatch(/Salário atual: R\$\s2\.000,00/);
    expect(msg).toMatch(/Novo salário: R\$\s2\.500,50/);
    expect(msg).toContain("Data da promoção: 23/12/2026");
    expect(msg).toContain("Solicitado por: Anselmo");
    expect(msg).toContain("Justificativa: Bom desempenho");
  });

  it("omite cliente e salários não informados, sem linhas em branco seguidas", () => {
    const msg = mensagemSolicitacaoPromocao({
      funcionario: "João", cargoNovo: "Líder", dataPromocao: "2026-01-05", justificativa: "Mérito",
    });
    expect(msg).not.toContain("Cliente:");
    expect(msg).not.toContain("alário");
    expect(msg).toContain("Cargo atual: Não informado");
    expect(msg).not.toContain("\n\n\n");
    expect(msg).toContain("Novo cargo: Líder\nData da promoção: 05/01/2026");
  });

  it("entende salário com vírgula e com ponto de milhar e de decimal", () => {
    const base = { funcionario: "A", cargoNovo: "B", dataPromocao: "2027-01-01", justificativa: "x" };
    expect(mensagemSolicitacaoPromocao({ ...base, salarioAtual: "2620,00", salarioNovo: "9.726.00" }))
      .toMatch(/Salário atual: R\$\s2\.620,00\nNovo salário: R\$\s9\.726,00/);
    expect(mensagemSolicitacaoPromocao({ ...base, salarioNovo: "1.234,56" })).toMatch(/Novo salário: R\$\s1\.234,56/);
  });
});
