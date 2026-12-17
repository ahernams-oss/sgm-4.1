import { describe, expect, it, vi } from "vitest";
import {
  enviarAgendamentoEntrevistador,
  mensagemAgendamentoCandidato,
  mensagemAgendamentoEntrevistador,
  TITULO_AGENDAMENTO_TECNICO,
} from "../agendamentoEntrevistador";

const dados = {
  entrevistador: { nome: "LEO MODESTO BESERRA", telefone: "5521999999999" },
  candidato: "Anselmo Hernams", processo: "40-2026", rp: 123, cargo: "AJUDANTE",
  data: "2026-12-17", hora: "10:00", local: " HOSPITAL RONALDO GAZOLLA - ACARI ",
};

const trechosObrigatorios = [
  TITULO_AGENDAMENTO_TECNICO,
  "Entrevistador: LEO MODESTO BESERRA",
  "RP Nº: 123",
  "Processo seletivo: 40-2026",
  "AJUDANTE",
  "Candidato: Anselmo Hernams",
  "17/12/2026",
  "10:00",
  "HOSPITAL RONALDO GAZOLLA - ACARI",
];

describe("avisos diretos do agendamento da entrevista técnica", () => {
  it("mostra o título e o nome do entrevistador no aviso do candidato", () => {
    const mensagem = mensagemAgendamentoCandidato(dados);
    for (const trecho of trechosObrigatorios) expect(mensagem).toContain(trecho);
  });

  it("prepara a cópia para o telefone do entrevistador com os mesmos dados", () => {
    const aviso = mensagemAgendamentoEntrevistador(dados);
    expect("erro" in aviso).toBe(false);
    if ("erro" in aviso) return;
    expect(aviso.telefone).toBe(dados.entrevistador.telefone);
    expect(aviso.telefone).not.toBe("5521971244891");
    for (const trecho of trechosObrigatorios) expect(aviso.mensagem).toContain(trecho);
  });
});

describe("aviso de agendamento ao entrevistador", () => {
  it("envia ao entrevistador os dados completos da entrevista", async () => {
    const enviar = vi.fn().mockResolvedValue({ success: true });
    expect(await enviarAgendamentoEntrevistador(dados, enviar)).toEqual({ success: true });
    expect(enviar).toHaveBeenCalledWith(dados.entrevistador.telefone, expect.stringContaining("Candidato: Anselmo Hernams"));
    for (const trecho of trechosObrigatorios) expect(enviar.mock.calls[0]?.[1]).toContain(trecho);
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
