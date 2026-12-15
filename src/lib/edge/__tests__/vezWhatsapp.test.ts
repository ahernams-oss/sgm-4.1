import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { reservar, aguardar } = vi.hoisted(() => ({ reservar: vi.fn(), aguardar: vi.fn(async () => {}) }));
vi.mock("@/lib/whatsappPacing", () => ({ reservarEnvioWhatsApp: reservar, aguardarEnvioWhatsApp: aguardar }));

import {
  ESPERA_MAXIMA_NA_REQUISICAO_MS, impressaoEnvio, lerContinuacao, vezDoEnvio,
} from "@/lib/edge/fns/_shared/vez-whatsapp";
import { enviarAguardandoVez } from "@/lib/whatsappEspera";

const AGORA = Date.parse("2026-12-15T22:00:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AGORA);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "segredo-teste");
  reservar.mockReset();
  aguardar.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("vez na fila do WhatsApp para envios da tela", () => {
  it("espera longa devolve a continuação em vez de segurar a requisição", async () => {
    reservar.mockResolvedValue(AGORA + 150_000);
    const impressao = await impressaoEnvio(["5521999999999", "Aviso"]);
    const vez = await vezDoEnvio({ etapa: "texto", impressao, continuacao: null, bloquear: false });
    expect(vez.pronto).toBe(false);
    if (vez.pronto) return;
    expect(vez.esperaMs).toBe(150_000);
    expect(await lerContinuacao(vez.continuar, impressao)).toEqual({ etapa: "texto", liberadoEm: AGORA + 150_000 });
  });

  it("a continuação mantém o horário reservado, sem nova reserva e sem encurtar o intervalo", async () => {
    reservar.mockResolvedValue(AGORA + 150_000);
    const impressao = await impressaoEnvio(["5521999999999", "Aviso"]);
    const primeira = await vezDoEnvio({ etapa: "texto", impressao, continuacao: null, bloquear: false });
    if (primeira.pronto) throw new Error("deveria aguardar");
    const continuacao = await lerContinuacao(primeira.continuar, impressao);

    // Voltou cedo demais: continua aguardando o mesmo horário.
    vi.setSystemTime(AGORA + 60_000);
    const cedo = await vezDoEnvio({ etapa: "texto", impressao, continuacao, bloquear: false });
    expect(cedo.pronto).toBe(false);

    // Perto do horário: aguarda o restante e libera exatamente no horário reservado.
    vi.setSystemTime(AGORA + 140_000);
    let liberou = false;
    const fim = vezDoEnvio({ etapa: "texto", impressao, continuacao, bloquear: false }).then(v => { liberou = v.pronto; });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(liberou).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await fim;
    expect(liberou).toBe(true);
    expect(reservar).toHaveBeenCalledTimes(1);
  });

  it("a continuação de uma mensagem não vale para outra", async () => {
    reservar.mockResolvedValue(AGORA + 150_000);
    const impressao = await impressaoEnvio(["5521999999999", "Aviso"]);
    const vez = await vezDoEnvio({ etapa: "texto", impressao, continuacao: null, bloquear: false });
    if (vez.pronto) throw new Error("deveria aguardar");
    const outra = await impressaoEnvio(["5521888888888", "Aviso"]);
    expect(await lerContinuacao(vez.continuar, outra)).toBeNull();
    expect(await lerContinuacao(vez.continuar + "x", impressao)).toBeNull();
  });

  it("espera curta e chamadas do próprio servidor continuam dentro da requisição", async () => {
    reservar.mockResolvedValue(AGORA + ESPERA_MAXIMA_NA_REQUISICAO_MS);
    const curta = vezDoEnvio({ etapa: "texto", impressao: "x", continuacao: null, bloquear: false });
    await vi.advanceTimersByTimeAsync(ESPERA_MAXIMA_NA_REQUISICAO_MS);
    expect((await curta).pronto).toBe(true);

    expect((await vezDoEnvio({ etapa: "texto", impressao: "x", continuacao: null, bloquear: true })).pronto).toBe(true);
    expect(aguardar).toHaveBeenCalledTimes(1);
  });
});

describe("tela aguardando a vez", () => {
  it("repete a chamada com a continuação até o envio concluir", async () => {
    const corpos: Record<string, unknown>[] = [];
    const esperas: number[] = [];
    const invocar = vi.fn(async (corpo: Record<string, unknown>) => {
      corpos.push(corpo);
      return corpos.length === 1
        ? { data: { success: false, aguardando: true, esperaMs: 140_000, continuar: "tok" }, error: null }
        : { data: { success: true }, error: null };
    });
    const r = await enviarAguardandoVez(invocar, { telefone: "1", mensagem: "Aviso" }, async ms => { esperas.push(ms); });
    expect(r.success).toBe(true);
    expect(esperas).toEqual([140_000]);
    expect(corpos[1]).toEqual({ telefone: "1", mensagem: "Aviso", continuar: "tok" });
  });

  it("erro do servidor é devolvido sem repetir o envio", async () => {
    const invocar = vi.fn(async () => ({ data: null, error: { message: "Erro 500" } }));
    const r = await enviarAguardandoVez(invocar, { telefone: "1" }, async () => {});
    expect(r).toEqual({ success: false, error: "Erro 500" });
    expect(invocar).toHaveBeenCalledTimes(1);
  });
});
