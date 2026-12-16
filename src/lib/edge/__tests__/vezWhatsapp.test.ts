import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { esperar, aguardar } = vi.hoisted(() => ({ esperar: vi.fn(), aguardar: vi.fn(async () => {}) }));
vi.mock("@/lib/whatsappPacing", () => ({ esperarVezWhatsApp: esperar, aguardarEnvioWhatsApp: aguardar }));

import {
  ESPERA_MAXIMA_NA_REQUISICAO_MS, corpoAguardando, impressaoEnvio, lerContinuacao, vezDoEnvio,
} from "@/lib/edge/fns/_shared/vez-whatsapp";
import { enviarAguardandoVez } from "@/lib/whatsappEspera";

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "segredo-teste");
  esperar.mockReset();
  aguardar.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("vez na fila do WhatsApp para envios da tela", () => {
  it("espera longa devolve quanto falta em vez de segurar a requisição, sem reservar lugar", async () => {
    esperar.mockResolvedValue(150_000);
    const impressao = await impressaoEnvio(["5521999999999", "Aviso"]);
    const vez = await vezDoEnvio({ etapa: "texto", impressao, bloquear: false });
    expect(esperar).toHaveBeenCalledWith(ESPERA_MAXIMA_NA_REQUISICAO_MS);
    expect(vez.pronto).toBe(false);
    if (vez.pronto) return;
    expect(vez.esperaMs).toBe(150_000);
    expect(corpoAguardando(vez).esperaMs).toBe(140_000);
    expect(await lerContinuacao(vez.continuar, impressao)).toEqual({ etapa: "texto" });
  });

  it("cada volta da tela disputa a vez de novo; só envia quando a fila libera", async () => {
    const impressao = await impressaoEnvio(["5521999999999", "Aviso"]);
    esperar.mockResolvedValueOnce(150_000).mockResolvedValueOnce(40_000).mockResolvedValueOnce(0);
    expect((await vezDoEnvio({ etapa: "texto", impressao, bloquear: false })).pronto).toBe(false);
    expect((await vezDoEnvio({ etapa: "texto", impressao, bloquear: false })).pronto).toBe(false);
    expect((await vezDoEnvio({ etapa: "texto", impressao, bloquear: false })).pronto).toBe(true);
    expect(esperar).toHaveBeenCalledTimes(3);
  });

  it("a continuação de uma mensagem não vale para outra", async () => {
    esperar.mockResolvedValue(150_000);
    const impressao = await impressaoEnvio(["5521999999999", "Aviso"]);
    const vez = await vezDoEnvio({ etapa: "documento", impressao, bloquear: false });
    if (vez.pronto) throw new Error("deveria aguardar");
    expect(await lerContinuacao(vez.continuar, impressao)).toEqual({ etapa: "documento" });
    const outra = await impressaoEnvio(["5521888888888", "Aviso"]);
    expect(await lerContinuacao(vez.continuar, outra)).toBeNull();
    expect(await lerContinuacao(vez.continuar + "x", impressao)).toBeNull();
  });

  it("chamadas do próprio servidor aguardam dentro da requisição", async () => {
    expect((await vezDoEnvio({ etapa: "texto", impressao: "x", bloquear: true })).pronto).toBe(true);
    expect(aguardar).toHaveBeenCalledTimes(1);
    expect(esperar).not.toHaveBeenCalled();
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
