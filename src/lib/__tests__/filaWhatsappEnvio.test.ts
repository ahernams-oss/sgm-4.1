import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
import { iniciarEnvioDaFila } from "../filaWhatsappEnvio";

beforeEach(() => invoke.mockReset());

describe("retomada do aviso do entrevistador", () => {
  it("libera a rodada interrompida para retomar depois de renovar a sessão", async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: "Não autorizado", status: 401 } });
    expect((await iniciarEnvioDaFila(vi.fn())).tipo).toBe("interrompida");
    invoke.mockResolvedValueOnce({ data: { success: true, processado: { id: "entrevistador", enviado: true } }, error: null })
      .mockResolvedValueOnce({ data: { success: true, vazia: true }, error: null });
    const atualizar = vi.fn();
    expect(await iniciarEnvioDaFila(atualizar)).toEqual({ tipo: "concluida" });
    expect(atualizar).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls.every(c => c[1].body.acao === "processar")).toBe(true);
  });
  it("compartilha uma única rodada e atualiza todas as telas interessadas", async () => {
    invoke.mockResolvedValueOnce({ data: { success: true, processado: { id: "entrevistador", enviado: true } }, error: null })
      .mockResolvedValueOnce({ data: { success: true, vazia: true }, error: null });
    const a = vi.fn(); const b = vi.fn();
    const primeira = iniciarEnvioDaFila(a);
    const segunda = iniciarEnvioDaFila(b);
    expect(primeira).toBe(segunda);
    await primeira;
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });
});