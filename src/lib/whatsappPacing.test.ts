import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aguardarEnvioWhatsApp, intervaloEnvioWhatsAppSegundos } from "./whatsappPacing";

describe("intervalo global de WhatsApp", () => {
  it("usa no mínimo 12 segundos", () => {
    expect(intervaloEnvioWhatsAppSegundos(() => 0)).toBe(12);
  });

  it("usa no máximo 40 segundos", () => {
    expect(intervaloEnvioWhatsAppSegundos(() => 0.999999)).toBe(40);
    expect(intervaloEnvioWhatsAppSegundos(() => 1)).toBe(40);
  });

  it("varia dentro da faixa", () => {
    expect(intervaloEnvioWhatsAppSegundos(() => 0.5)).toBe(26);
  });

  it("passa o intervalo à fila compartilhada do banco", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null }));
    const db = { rpc } as unknown as SupabaseClient;
    await aguardarEnvioWhatsApp(db);
    expect(rpc).toHaveBeenCalledWith("sgm_aguardar_envio_whatsapp", {
      _segundos: expect.any(Number),
    });
    const segundos = rpc.mock.calls[0]?.[1]._segundos;
    expect(segundos).toBeGreaterThanOrEqual(12);
    expect(segundos).toBeLessThanOrEqual(40);
  });

  it("não libera o envio quando a fila falha", async () => {
    const db = { rpc: vi.fn(async () => ({ data: null, error: { message: "indisponível" } })) } as unknown as SupabaseClient;
    await expect(aguardarEnvioWhatsApp(db)).rejects.toThrow("intervalo de segurança");
  });
});
