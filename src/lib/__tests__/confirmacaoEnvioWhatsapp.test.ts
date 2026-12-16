import { describe, expect, it, vi } from "vitest";
import { confirmarEnvioWhatsapp } from "../confirmacaoEnvioWhatsapp";

describe("confirmarEnvioWhatsapp", () => {
  it("não registra data nem hora quando o envio falha", async () => {
    const registrar = vi.fn();
    const agora = vi.fn(() => "2026-12-16T01:58:00.000Z");

    const resultado = await confirmarEnvioWhatsapp({
      enviar: vi.fn().mockResolvedValue({ success: false, error: "Falha no provedor" }),
      registrar,
      agora,
    });

    expect(resultado.success).toBe(false);
    expect(registrar).not.toHaveBeenCalled();
    expect(agora).not.toHaveBeenCalled();
  });

  it("registra a confirmação somente após a resposta de sucesso", async () => {
    const eventos: string[] = [];
    const resultado = await confirmarEnvioWhatsapp({
      enviar: async () => {
        eventos.push("resposta de sucesso");
        return { success: true };
      },
      registrar: async (enviadoEm) => {
        eventos.push(`confirmação ${enviadoEm}`);
      },
      agora: () => "2026-12-16T01:58:00.000Z",
    });

    expect(resultado.success).toBe(true);
    expect(eventos).toEqual([
      "resposta de sucesso",
      "confirmação 2026-12-16T01:58:00.000Z",
    ]);
  });
});
