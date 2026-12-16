import { afterEach, describe, expect, it, vi } from "vitest";
import { aguardarEnvioWhatsApp, esperarVezWhatsApp, intervaloEnvioWhatsAppSegundos } from "./whatsappPacing";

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

  it("toma a vez na fila compartilhada do banco com intervalo de 12 a 180 s", async () => {
    const fetchMock = reservarResposta(null);
    await aguardarEnvioWhatsApp();
    const chamada = fetchMock.mock.calls.find(([url]) => String(url).includes("/rpc/sgm_tomar_vez_whatsapp"));
    expect(chamada).toBeDefined();
    const corpo = JSON.parse(String(chamada?.[1]?.body));
    expect(corpo._segundos).toBeGreaterThanOrEqual(12);
    expect(corpo._segundos).toBeLessThanOrEqual(180);
  });

  it("aguarda a fila liberar e só então toma a vez", async () => {
    vi.useFakeTimers();
    const fetchMock = reservarResposta(new Date(Date.now() + 12_000).toISOString());
    let concluiu = false;
    const espera = aguardarEnvioWhatsApp().then(() => { concluiu = true; });
    await vi.advanceTimersByTimeAsync(11_000);
    expect(concluiu).toBe(false);
    fetchMock.mockImplementation(async () => Response.json(null));
    await vi.advanceTimersByTimeAsync(1_500);
    await espera;
    expect(concluiu).toBe(true);
  });

  it("espera limitada devolve quanto falta sem tomar a vez nem aguardar a fila inteira", async () => {
    reservarResposta(new Date(Date.now() + 150_000).toISOString());
    const falta = await esperarVezWhatsApp(20_000);
    expect(falta).toBeGreaterThan(140_000);
    expect(falta).toBeLessThanOrEqual(150_000);
  });

  it("não libera o envio quando a fila falha", async () => {
    reservarResposta({ message: "indisponível" }, 500);
    await expect(aguardarEnvioWhatsApp()).rejects.toThrow("intervalo de segurança");
  });
});
