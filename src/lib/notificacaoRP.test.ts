import { afterEach, describe, expect, it, vi } from "vitest";
import { notificarRpServidor } from "./notificacaoRP.server";

import { esperarVezWhatsApp } from "./whatsappPacing";
import { percorrerAvisosRP } from "./notificacaoRP";

vi.mock("./whatsappPacing", () => ({ aguardarEnvioWhatsApp: vi.fn(async () => {}), esperarVezWhatsApp: vi.fn(async () => 0) }));
vi.mock("./notificacaoRP.functions", () => ({ notificarRequisicaoPessoal: vi.fn() }));

function banco() {
  const linhas: Record<string, unknown> = {
    requisicoes: { solicitante_usuario_id: "usuario-original" },
    empresa: { whatsapp_selecao: "120363414428403104@g.us" },
    usuarios: { telefone: "(21) 97124-4891" },
  };
  const eq = vi.fn();
  const db = { rpc: vi.fn(async () => ({ data: null, error: null })), from: (tabela: string) => {
    const cadeia = { select: () => cadeia, limit: () => cadeia, eq: (...args: unknown[]) => { eq(...args); return cadeia; }, maybeSingle: async () => ({ data: linhas[tabela], error: null }) };
    return cadeia;
  } };
  return { db: db as unknown as Parameters<typeof notificarRpServidor>[0], eq };
}
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("envio das etapas de pessoal", () => {
  it("busca o telefone pelo ID original e envia para os dois destinos cadastrados", async () => {
    vi.stubEnv("PLUGSEND_TOKEN", "test-only");
    const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ success: true })));
    vi.stubGlobal("fetch", fetch);
    const { db, eq } = banco();
    expect(await notificarRpServidor(db, "rp-1", "Etapa registrada")).toEqual({ success: true, avisos: [] });
    expect(eq).toHaveBeenCalledWith("id", "usuario-original");
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body).number)).toEqual(["120363414428403104@g.us", "5521971244891"]);
  });
  it("uma falha no grupo não impede a tentativa para o solicitante", async () => {
    vi.stubEnv("PLUGSEND_TOKEN", "test-only");
    const fetch = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(new Response('{"success":true}'));
    vi.stubGlobal("fetch", fetch);
    const { db } = banco();
    const resultado = await notificarRpServidor(db, "rp-1", "Contratação finalizada");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(resultado.success).toBe(false);
    expect(resultado.avisos).toHaveLength(1);
  });
  it("em etapas, envia um destino por chamada e informa o próximo", async () => {
    vi.stubEnv("PLUGSEND_TOKEN", "test-only");
    const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ success: true })));
    vi.stubGlobal("fetch", fetch);
    const { db } = banco();
    expect(await notificarRpServidor(db, "rp-1", "Etapa", { indice: 0 })).toEqual({ success: true, avisos: [], proximo: 1 });
    expect(await notificarRpServidor(db, "rp-1", "Etapa", { indice: 1 })).toEqual({ success: true, avisos: [], proximo: null });
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body).number)).toEqual(["120363414428403104@g.us", "5521971244891"]);
  });
  it("em etapas, fila ocupada devolve a espera sem enviar nem segurar a requisição", async () => {
    vi.stubEnv("PLUGSEND_TOKEN", "test-only");
    vi.mocked(esperarVezWhatsApp).mockResolvedValueOnce(150_000);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { db } = banco();
    expect(await notificarRpServidor(db, "rp-1", "Etapa", { indice: 0 })).toEqual({ success: false, avisos: [], proximo: 0, esperaMs: 150_000 });
    expect(fetch).not.toHaveBeenCalled();
  });
});
describe("tela acompanhando os avisos da requisição", () => {
  it("aguarda a fila e repete o mesmo destino, depois segue para o próximo", async () => {
    const indices: number[] = [];
    const esperas: number[] = [];
    const respostas = [
      { avisos: [], proximo: 0, esperaMs: 150_000 },
      { avisos: [], proximo: 1 },
      { avisos: ["O serviço recusou um dos avisos pelo WhatsApp."], proximo: null },
    ];
    const avisos = await percorrerAvisosRP(async i => { indices.push(i); return respostas[indices.length - 1]; }, async ms => { esperas.push(ms); });
    expect(indices).toEqual([0, 0, 1]);
    expect(esperas).toEqual([140_000]);
    expect(avisos).toEqual(["O serviço recusou um dos avisos pelo WhatsApp."]);
  });
});
