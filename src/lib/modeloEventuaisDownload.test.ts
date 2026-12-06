import { afterEach, describe, expect, it, vi } from "vitest";
import { carregarModeloEventuais } from "./modeloEventuaisDownload";

afterEach(() => vi.unstubAllGlobals());

describe("download do modelo de serviços eventuais", () => {
  it("prepara o arquivo Excel com o tipo correto para salvar sem navegar", async () => {
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(bytes)));
    const blob = await carregarModeloEventuais();
    expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
  });
  it("não salva uma página HTML recebida no lugar da planilha", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<!doctype html>")));
    await expect(carregarModeloEventuais()).rejects.toThrow("não é uma planilha válida");
  });
  it("informa falhas de carregamento em vez de baixar um arquivo inválido", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    await expect(carregarModeloEventuais()).rejects.toThrow("Não foi possível carregar");
  });
});