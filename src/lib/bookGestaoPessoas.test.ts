import { describe, expect, it } from "vitest";
import { GRUPOS_BOOK, RELATORIOS_BOOK, montarRelatorioBook, parseDataBook, situacaoExame, tempoDeCasa, type DadosBook, type FuncBook } from "./bookGestaoPessoas";

const func = (p: Partial<FuncBook> & { nome: string }): FuncBook => ({
  id: p.nome, cargoId: "c1", clienteId: "k1", status: "Ativo", tipoContrato: "CLT",
  dataAdmissao: "", dataDemissao: "", dataNascimento: "", experienciaFim: "", ...p,
});

const dados: DadosBook = {
  hoje: new Date(2026, 11, 23),
  nomeCliente: (id) => (id === "k1" ? "Hospital" : ""),
  nomeCargo: (id) => (id === "c1" ? "Eletricista" : ""),
  requisicoes: [
    { id: "r1", numero: 1, dataCriacao: "01/12/2026", unidade: "UPA", cargoNome: "Eletricista", tipoVaga: "Nova", status: "Aprovada" },
    { id: "r2", numero: 2, dataCriacao: "02/12/2026", unidade: "UPA", cargoNome: "Pintor", tipoVaga: "Nova", status: "Pendente" },
    { id: "r3", numero: 3, dataCriacao: "03/12/2026", unidade: "Sede", cargoNome: "Eletricista", tipoVaga: "Nova", status: "Cancelada" },
  ],
  processos: [
    { id: "p1", numero: 5, requisicaoId: "r1", dataCriacao: "05/12/2026", candidatos: [
      { nome: "Bia", etapaAtual: "contratacao", contratacaoFinalizada: true, dataContratacao: "15/12/2026" },
      { nome: "Ana", etapaAtual: "entrevista_tecnica", statusTecnico: "reprovado" },
    ] },
    { id: "p2", numero: 6, requisicaoId: "fora-do-filtro", dataCriacao: "06/12/2026", candidatos: [{ nome: "Zé" }] },
  ],
  funcionarios: [
    func({ nome: "Carlos", dataAdmissao: "2020-12-24", dataNascimento: "1980-03-10" }),
    func({ nome: "Alice", dataAdmissao: "2026-12-01", dataNascimento: "1990-01-05", experienciaFim: "2027-01-02", clienteId: "" }),
    func({ nome: "Davi", status: "Inativo", dataAdmissao: "2019-01-01", dataDemissao: "2026-11-30", dataNascimento: "1985-02-01" }),
  ],
  exames: [
    { funcionario_nome: "Carlos", tipo_exame: "Periódico", data_vencimento: "2026-12-01" },
    { funcionario_nome: "Alice", tipo_exame: "Admissional", data_vencimento: "2027-01-10" },
  ],
};

describe("book de gestão de pessoas", () => {
  it("oferece ao menos 12 relatórios e todos geram tabela com colunas", () => {
    expect(RELATORIOS_BOOK.length).toBeGreaterThanOrEqual(12);
    expect(GRUPOS_BOOK.flatMap((g) => g.relatorios).length).toBe(RELATORIOS_BOOK.length);
    for (const r of RELATORIOS_BOOK) {
      const t = montarRelatorioBook(r.value, dados);
      expect(t.head.length).toBeGreaterThan(1);
      for (const linha of t.body) expect(linha.length).toBe(t.head.length);
    }
  });

  it("lê datas nos dois formatos e rejeita as inválidas", () => {
    expect(parseDataBook("2026-12-23")?.getDate()).toBe(23);
    expect(parseDataBook("23/12/2026")?.getMonth()).toBe(11);
    expect(parseDataBook("31/02/2026")).toBeNull();
    expect(parseDataBook("")).toBeNull();
  });

  it("soma requisições por status e por unidade", () => {
    expect(montarRelatorioBook("req_status", dados).body.at(-1)).toEqual(["TOTAL", 3, "100,0%"]);
    const upa = montarRelatorioBook("req_unidade", dados).body.find((l) => l[0] === "UPA");
    expect(upa).toEqual(["UPA", 2, 1, 0, 1, 0, 0, 0]);
    expect(montarRelatorioBook("req_unidade", dados).body.find((l) => l[0] === "Sede")?.at(-1)).toBe(1);
  });

  it("processos seguem as requisições filtradas e classificam os candidatos", () => {
    expect(montarRelatorioBook("ps_resumo", dados).body).toEqual([["05-2026", 1, "Eletricista", "UPA", "05/12/2026", 2, 1, "Concluído"]]);
    expect(montarRelatorioBook("ps_candidatos", dados).body.map((l) => [l[3], l[6]])).toEqual([["Ana", "Reprovado"], ["Bia", "Contratado"]]);
    expect(montarRelatorioBook("ps_contratados", dados).body).toEqual([["Bia", "05-2026", "Eletricista", "UPA", "15/12/2026"]]);
  });

  it("admissões e desligamentos respeitam o período", () => {
    const dez = { ...dados, inicio: new Date(2026, 11, 1), fim: new Date(2026, 11, 31) };
    expect(montarRelatorioBook("func_admissoes", dez).body.map((l) => l[0])).toEqual(["Alice"]);
    expect(montarRelatorioBook("func_desligamentos", dez).body).toEqual([]);
    expect(montarRelatorioBook("func_desligamentos", dados).body.map((l) => l[0])).toEqual(["Davi"]);
  });

  it("quadro por cliente, aniversariantes, experiência e tempo de casa", () => {
    expect(montarRelatorioBook("func_cliente", dados).body).toEqual([
      ["Hospital", 2, 1, 0, 0, 1], ["Sem cliente", 1, 1, 0, 0, 0], ["TOTAL", 3, 2, 0, 0, 1],
    ]);
    expect(montarRelatorioBook("func_aniversariantes", dados).body.map((l) => [l[0], l[1], l[2]])).toEqual([["Janeiro", 5, "Alice"], ["Março", 10, "Carlos"]]);
    expect(montarRelatorioBook("func_experiencia", dados).body.map((l) => [l[0], l[5]])).toEqual([["Alice", 10]]);
    expect(tempoDeCasa(new Date(2020, 11, 24), dados.hoje)).toBe("5 anos e 11 meses");
    expect(tempoDeCasa(new Date(2026, 11, 1), dados.hoje)).toBe("Menos de 1 mês");
  });

  it("classifica o exame pelo vencimento", () => {
    expect(situacaoExame("2026-12-01", dados.hoje)).toBe("Vencido");
    expect(situacaoExame("2027-01-10", dados.hoje)).toBe("A vencer (30 dias)");
    expect(situacaoExame("2027-06-01", dados.hoje)).toBe("Em dia");
    expect(situacaoExame(null, dados.hoje)).toBe("Sem vencimento");
  });
});
