import { describe, expect, it, vi } from "vitest";
import { enviarAgendamentoEntrevistador } from "../agendamentoEntrevistador";

const dados = {
  entrevistador: { nome: "Entrevistador", telefone: "5521999999999" },
  candidato: "Candidato", processo: "PS 21-2026", cargo: "OFICIAL DE ELÉTRICA",
  data: "2026-12-17", hora: "10:00", local: " HOSPITAL RONALDO GAZOLLA - ACARI ",
};

describe("aviso de agendamento ao entrevistador", () => {
  it("envia ao entrevistador os dados completos da entrevista", async () => {
    const enviar = vi.fn().mockResolvedValue({ success: true });
    expect(await enviarAgendamentoEntrevistador(dados, enviar)).toEqual({ success: true });
    expect(enviar).toHaveBeenCalledWith(dados.entrevistador.telefone, expect.stringContaining("Candidato: Candidato"));
    for (const trecho of ["PS 21-2026", "OFICIAL DE ELÉTRICA", "17/12/2026", "10:00", "HOSPITAL RONALDO GAZOLLA - ACARI"]) {
      expect(enviar.mock.calls[0]?.[1]).toContain(trecho);
    }
  });
  it("não envia sem entrevistador cadastrado", async () => {
    const enviar = vi.fn();
    expect((await enviarAgendamentoEntrevistador({ ...dados, entrevistador: null }, enviar)).success).toBe(false);
    expect(enviar).not.toHaveBeenCalled();
  });
  it("não envia sem telefone e explica a ausência", async () => {
    const enviar = vi.fn();
    expect((await enviarAgendamentoEntrevistador({ ...dados, entrevistador: { nome: "Leo", telefone: "" } }, enviar)).error).toContain("Leo não tem telefone");
    expect(enviar).not.toHaveBeenCalled();
  });
  it("preserva a falha do serviço sem confirmar sucesso", async () => {
    const enviar = vi.fn().mockResolvedValue({ success: false, error: "Falha no serviço" });
    expect(await enviarAgendamentoEntrevistador(dados, enviar)).toEqual({ success: false, error: "Falha no serviço" });
  });
  it("trata erro inesperado sem interromper o registro do agendamento", async () => {
    const enviar = vi.fn().mockRejectedValue(new Error("Sem conexão"));
    expect(await enviarAgendamentoEntrevistador(dados, enviar)).toEqual({ success: false, error: "Sem conexão" });
  });
});