import { describe, expect, it } from "vitest";
import { emptyFuncionarioForm, type Funcionario } from "@/contexts/FuncionariosContext";
import { dataBR, diasAte, linhaDadosFuncionario, montarDadosFuncionarios, montarRelatorioFuncionarios } from "./funcionariosExcel";

const refs = { cargos: { "cargo-1": "Pintor" }, clientes: { "cliente-1": "Hospital Central" } };
function funcionario(patch: Partial<Funcionario> = {}): Funcionario {
  return { ...emptyFuncionarioForm, id: "func-1", nome: "Maria Silva", cpf: "123.456.789-00", cargoId: "cargo-1", clienteId: "cliente-1", status: "Ativo", dataAdmissao: "2025-01-10", ...patch };
}

describe("exportação completa de funcionários", () => {
  it("exporta todos os funcionários fornecidos, com cargo e cliente resolvidos", () => {
    const dados = montarDadosFuncionarios([funcionario(), funcionario({ id: "func-2", nome: "João Souza" })], refs, ["Status: Ativo"]);
    expect(dados.secoes[0]?.linhas).toHaveLength(2);
    expect(linhaDadosFuncionario(funcionario(), refs)[23]).toBe("Pintor");
    expect(linhaDadosFuncionario(funcionario(), refs)[24]).toBe("Hospital Central");
    expect(dados.filtros).toEqual(["Status: Ativo"]);
  });

  it("separa os registros relacionados sem incluir conteúdo de anexos", () => {
    const f = funcionario({ dependentes: [{ id: "d1", nome: "Ana", cpf: "111", dataNascimento: "2020-01-01", grauParentesco: "Filha", anexos: [] }] });
    const dados = montarDadosFuncionarios([f], refs);
    expect(dados.secoes.find(s => s.nome === "Dependentes")?.linhas[0]?.[3]).toBe("Ana");
    expect(dados.secoes.find(s => s.nome === "Documentos")?.titulo).toContain("sem conteúdo");
  });
});

describe("relatórios de funcionários", () => {
  it("consolida situação, cliente e cargo sem perder funcionários", () => {
    const r = montarRelatorioFuncionarios("situacao", [funcionario(), funcionario({ id: "func-2", nome: "João", status: "Inativo" })], refs, { hoje: "2026-12-04" });
    expect(r.secoes[1]?.linhas).toHaveLength(2);
    const resumo = r.secoes[0]?.linhas ?? [];
    expect(resumo.find(l => l[0] === "Status" && l[1] === "Ativo")?.[2]).toMatchObject({ result: 1 });
    expect(resumo.find(l => l[0] === "Cliente/Unidade" && l[1] === "Hospital Central")?.[2]).toMatchObject({ result: 2 });
  });

  it("respeita as datas inicial e final tanto na admissão quanto no desligamento", () => {
    const lista = [
      funcionario({ id: "1", nome: "Admitido", dataAdmissao: "2026-11-01" }),
      funcionario({ id: "2", nome: "Desligado", dataAdmissao: "2024-01-01", dataDemissao: "2026-11-15", status: "Inativo" }),
      funcionario({ id: "3", nome: "Fora", dataAdmissao: "2026-10-31" }),
    ];
    const r = montarRelatorioFuncionarios("movimentacoes", lista, refs, { dataInicio: "2026-11-01", dataFim: "2026-11-30", hoje: "2026-12-04" });
    expect(r.secoes[1]?.linhas.map(l => [l[0], l[1]])).toEqual([["Admissão", "Admitido"], ["Desligamento", "Desligado"]]);
  });

  it("lista aniversariantes do mês por dia, com cliente, cargo e contato", () => {
    const lista = [
      funcionario({ id: "1", nome: "Mais tarde", dataNascimento: "1990-12-20", telefone: "21999990000" }),
      funcionario({ id: "2", nome: "Mais cedo", dataNascimento: "1985-12-05", telefone: "21888880000" }),
      funcionario({ id: "3", nome: "Outro mês", dataNascimento: "1992-11-05" }),
    ];
    const r = montarRelatorioFuncionarios("aniversariantes", lista, refs, { mes: 12, hoje: "2026-12-04" });
    expect(r.secoes[1]?.linhas.map(l => l[0])).toEqual(["Mais cedo", "Mais tarde"]);
    expect(r.secoes[1]?.linhas[0]?.[6]).toBe("21888880000");
  });

  it("inclui experiência, NR e exame vencidos ou dentro do prazo e exclui o que está distante", () => {
    const f = funcionario({ experienciaPrimeiraEtapa: "2026-12-01", experienciaFim: "2027-01-10", nrs: [{ id: "nr1", numero: "35", descricao: "Altura", dataEntrega: "2026-01-01", dataValidade: "2026-12-10" }] });
    const r = montarRelatorioFuncionarios("vencimentos", [f], refs, { hoje: "2026-12-04", dias: 30, exames: [{ funcionario_id: f.id, tipo_exame: "Periódico", data_vencimento: "2026-12-20" }, { funcionario_id: "outro", tipo_exame: "Externo", data_vencimento: "2026-12-05" }] });
    expect(r.secoes[1]?.linhas.map(l => l[0])).toEqual(["Experiência", "NR", "Exame"]);
    expect(diasAte("2026-12-01", "2026-12-04")).toBe(-3);
    expect(dataBR("2026-12-04")).toBe("04/12/2026");
  });
});
