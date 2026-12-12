import { afterEach, describe, expect, it, vi } from "vitest";
import { aguardarEnvioWhatsApp, intervaloEnvioWhatsAppSegundos } from "./whatsappPacing";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function reservarResposta(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SUPABASE_URL", "https://banco-teste.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "chave-teste");
  return fetchMock;
}

describe("intervalo global de WhatsApp", () => {
  it("usa no mínimo 12 segundos", () => {
    expect(intervaloEnvioWhatsAppSegundos(() => 0)).toBe(12);
  });

  it("usa no máximo 180 segundos", () => {
    expect(intervaloEnvioWhatsAppSegundos(() => 0.999999)).toBe(180);
    expect(intervaloEnvioWhatsAppSegundos(() => 1)).toBe(180);
  });

  it("varia dentro da faixa", () => {
    expect(intervaloEnvioWhatsAppSegundos(() => 0.5)).toBe(96);
  });

  it("reserva o intervalo na fila compartilhada do banco", async () => {
    const fetchMock = reservarResposta(new Date(Date.now() - 1000).toISOString());
    await aguardarEnvioWhatsApp();
    const chamada = fetchMock.mock.calls.find(([url]) => String(url).includes("/rpc/sgm_reservar_envio_whatsapp"));
    expect(chamada).toBeDefined();
    const corpo = JSON.parse(String(chamada?.[1]?.body));
    expect(corpo._segundos).toBeGreaterThanOrEqual(12);
    expect(corpo._segundos).toBeLessThanOrEqual(180);
  });

  it("aguarda até o horário reservado", async () => {
    vi.useFakeTimers();
    reservarResposta(new Date(Date.now() + 12_000).toISOString());
    let concluiu = false;
    const espera = aguardarEnvioWhatsApp().then(() => { concluiu = true; });
    await vi.advanceTimersByTimeAsync(11_000);
    expect(concluiu).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);
    await espera;
    expect(concluiu).toBe(true);
  });

  it("não libera o envio quando a fila falha", async () => {
    reservarResposta({ message: "indisponível" }, 500);
    await expect(aguardarEnvioWhatsApp()).rejects.toThrow("intervalo de segurança");
  });
});
