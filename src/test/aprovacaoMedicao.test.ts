import { describe, expect, it } from "vitest";
import { LANC_AGUARDANDO, LANC_APROVADO, LANC_REPROVADO, decidirLancamento, mensagemMedicaoLancada, telefonesDiretoresGerais, totaisMedicao, valorComprometido } from "@/lib/aprovacaoMedicao";

const lancs = [
  { id: "a", status: "Liberada", valor_total: 25005 },
  { id: "b", status: LANC_AGUARDANDO, valor_total: 10000 },
  { id: "c", status: LANC_REPROVADO, valor_total: 5000 },
];

describe("aprovação de medição", () => {
  it("lançamento aguardando aprovação não entra no valor medido", () => {
    const t = totaisMedicao(75000, lancs);
    expect(t.valor_total_medido).toBe(25005);
    expect(t.percentual_medido).toBeCloseTo(33.34, 2);
    expect(t.status).toBe("Em Andamento");
  });

  it("pendente ocupa o saldo do contrato; reprovado libera", () => {
    expect(valorComprometido(lancs)).toBe(35005);
  });

  it("aprovar libera o lançamento e soma ao medido", () => {
    const novos = decidirLancamento(lancs, "b", { decisao: "aprovar", por: "Ana", em: "2026-12-30T20:00:00Z" });
    expect(novos?.find((l) => l.id === "b")).toMatchObject({ status: LANC_APROVADO, aprovado_por: "Ana" });
    expect(totaisMedicao(75000, novos ?? []).valor_total_medido).toBe(35005);
  });

  it("reprovar guarda o motivo e não soma", () => {
    const novos = decidirLancamento(lancs, "b", { decisao: "reprovar", por: "Ana", em: "x", motivo: " valor errado " });
    expect(novos?.find((l) => l.id === "b")).toMatchObject({ status: LANC_REPROVADO, motivo_reprovacao: "valor errado" });
    expect(totaisMedicao(75000, novos ?? []).valor_total_medido).toBe(25005);
  });

  it("só decide lançamento que aguarda aprovação", () => {
    expect(decidirLancamento(lancs, "a", { decisao: "reprovar", por: "Ana", em: "x" })).toBeNull();
  });

  it("medição conclui quando o liberado atinge o contratado", () => {
    expect(totaisMedicao(36180, [{ id: "x", status: "Liberada", valor_total: 36180 }]).status).toBe("Concluída");
  });

  it("aviso informa cliente, valor e que aguarda aprovação", () => {
    const m = mensagemMedicaoLancada({ cliente: "UFF", numeroMedicao: 1, numeroLancamento: 2, descricao: "RAPEL", valor: 10000, percentual: 13.33, lancadoPor: "João" });
    expect(m).toContain("AGUARDANDO APROVAÇÃO");
    expect(m).toContain("Cliente / Obra: UFF");
    expect(m).toContain("13,33% do contrato");
    expect(m).toContain("Lançado por: João");
  });
});

describe("aviso de medição aos diretores", () => {
  const cargos = [{ id: "dg", nome: "Diretor Geral Lasant" }, { id: "sup", nome: "Supervisor Lasant" }];
  it("avisa somente usuários ativos com cargo Diretor Geral Lasant, sem repetir telefone", () => {
    const usuarios = [
      { cargoId: "dg", telefone: "(21) 99999-0001", ativo: true },
      { cargoId: "dg", telefone: "21999990001" },
      { cargoId: "dg", telefone: "21999990002", ativo: false },
      { cargoId: "dg", telefone: "" },
      { cargoId: "sup", telefone: "21999990003", ativo: true },
    ];
    expect(telefonesDiretoresGerais(usuarios, cargos)).toEqual(["(21) 99999-0001"]);
  });
});
