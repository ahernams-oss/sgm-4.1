import { describe, expect, it } from "vitest";
import { programacaoSolicitacao } from "./programacaoSolicitacao";

describe("programação da solicitação", () => {
  it("preserva a data e a hora de início informadas", () => {
    expect(programacaoSolicitacao(true, "2026-12-03", "14:30")).toEqual({
      programado: true, data_inicio_programado: "2026-12-03", hora_inicio_programado: "14:30",
    });
  });
  it("exige data e hora ao marcar Programado", () => {
    expect(() => programacaoSolicitacao(true, "", "14:30")).toThrow();
    expect(() => programacaoSolicitacao(true, "2026-12-03", "")).toThrow();
  });
  it("rejeita data inexistente e hora fora do intervalo", () => {
    expect(() => programacaoSolicitacao(true, "2026-02-30", "14:30")).toThrow();
    expect(() => programacaoSolicitacao(true, "2026-12-03", "24:00")).toThrow();
  });
  it("limpa o agendamento quando Programado está desmarcado", () => {
    expect(programacaoSolicitacao(false, "2026-12-03", "14:30")).toEqual({
      programado: false, data_inicio_programado: null, hora_inicio_programado: null,
    });
  });
});