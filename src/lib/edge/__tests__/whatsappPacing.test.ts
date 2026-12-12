import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { aguardar } = vi.hoisted(() => ({ aguardar: vi.fn(async () => {}) }));

vi.mock("@/lib/whatsappPacing", () => ({ aguardarEnvioWhatsApp: aguardar }));
vi.mock("@/lib/edge/permissao", () => ({
  exigirAcesso: vi.fn(async () => ({ ok: true, chamador: { tipo: "servico" } })),
  podeModulo: vi.fn(() => true),
  pode: vi.fn(() => true),
  MODULOS_MENSAGENS: [],
}));
vi.mock("@/lib/edge/fns/_shared/destinatarios", () => ({
  telefoneCadastrado: vi.fn(async () => true),
  emailsCadastrados: vi.fn(),
  sanitizarHtmlEmail: vi.fn(),
  MSG_DESTINO_NAO_CADASTRADO: "destino não cadastrado",
}));

import enviarWhatsapp from "@/lib/edge/fns/send-whatsapp/index";
import enviarPlugsend from "@/lib/edge/fns/send-plugsend/index";

beforeEach(() => {
  vi.stubEnv("PLUGSEND_TOKEN", "token-teste");
  aguardar.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function requisicao(nome: string) {
  return new Request(`http://interno/${nome}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      telefone: "5521999999999",
      mensagem: "Aviso",
      documentUrl: "data:application/pdf;base64,JVBERi0=",
      documentFilename: "aviso.pdf",
    }),
  });
}

describe("fila nos pontos centrais de envio", () => {
  it.each([
    ["send-whatsapp", enviarWhatsapp],
    ["send-plugsend", enviarPlugsend],
  ] as const)("%s aguarda separadamente antes do texto e do PDF", async (nome, handler) => {
    const eventos: string[] = [];
    aguardar.mockImplementation(async () => { eventos.push("intervalo"); });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      eventos.push(String(url).split("/").pop() ?? "");
      return Response.json({ success: true });
    }));

    const resposta = await handler(requisicao(nome));
    expect(resposta.status).toBe(200);
    expect(aguardar).toHaveBeenCalledTimes(2);
    expect(eventos).toEqual(["intervalo", "text", "intervalo", "media"]);
  });

  it("não chama o provedor quando a fila não libera o envio", async () => {
    aguardar.mockRejectedValueOnce(new Error("fila indisponível"));
    const provedor = vi.fn();
    vi.stubGlobal("fetch", provedor);
    await enviarWhatsapp(requisicao("send-whatsapp"));
    expect(provedor).not.toHaveBeenCalled();
  });
});
