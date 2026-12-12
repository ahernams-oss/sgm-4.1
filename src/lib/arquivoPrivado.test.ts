// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirArquivoPrivado, blobDeBase64, textoDeBase64, tipoDoNome } from "./arquivoPrivado";

const { download, assinar } = vi.hoisted(() => ({ download: vi.fn(), assinar: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ download, createSignedUrl: assinar }) } },
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("abertura de arquivo privado sem link durável", () => {
  it("baixa com a sessão do usuário e abre uma cópia na memória", async () => {
    const bytes = new TextEncoder().encode("%PDF-1");
    download.mockResolvedValue({ error: null, data: { type: "application/pdf", arrayBuffer: async () => bytes.buffer } });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:copia-1");
    const abrir = vi.spyOn(window, "open").mockReturnValue({} as Window);

    await expect(abrirArquivoPrivado("contratos-anexos", "a/recibo.pdf", "recibo.pdf")).resolves.toBe(true);

    expect(download).toHaveBeenCalledWith("a/recibo.pdf");
    expect(assinar).not.toHaveBeenCalled();
    expect(abrir).toHaveBeenCalledWith("blob:copia-1", "_blank");
  });

  it("não abre nada quando o arquivo não está disponível", async () => {
    download.mockResolvedValue({ error: { message: "sem acesso" }, data: null });
    const abrir = vi.spyOn(window, "open").mockReturnValue({} as Window);

    await expect(abrirArquivoPrivado("contratos-anexos", "a/recibo.pdf", "recibo.pdf")).resolves.toBe(false);

    expect(abrir).not.toHaveBeenCalled();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("converte bytes do servidor mantendo o tipo do arquivo", () => {
    expect(tipoDoNome("nota.PDF")).toBe("application/pdf");
    expect(tipoDoNome("arquivo.xyz")).toBe("application/octet-stream");
    expect(textoDeBase64(btoa("xml de teste"))).toBe("xml de teste");
    const blob = blobDeBase64(btoa("conteudo"), "foto.jpg");
    expect(blob.type).toBe("image/jpeg");
    expect(blob.size).toBe("conteudo".length);
  });
});
