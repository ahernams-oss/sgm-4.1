import { describe, expect, it } from "vitest";
import { dataUrlParaBlob, nomeSeguroArquivo } from "@/lib/downloadArquivo";

describe("nome de arquivo enviado para a pasta de Downloads", () => {
  it("troca caracteres que o sistema operacional recusa", () => {
    expect(nomeSeguroArquivo('a/b:c*d?e<f>g"h|i.pdf')).toBe("a_b_c_d_e_f_g_h_i.pdf");
  });

  it("usa o nome padrão quando sobra vazio", () => {
    expect(nomeSeguroArquivo("   ", "documento-1.pdf")).toBe("documento-1.pdf");
    expect(nomeSeguroArquivo("", "x")).toBe("x");
  });
});

describe("anexo guardado em memória vira arquivo", () => {
  it("decodifica data URL base64 preservando bytes e tipo", async () => {
    const blob = dataUrlParaBlob("data:application/pdf;base64,JVBERi0xLjAK");
    expect(blob.type).toBe("application/pdf");
    expect(new TextDecoder().decode(await blob.arrayBuffer())).toBe("%PDF-1.0\n");
  });

  it("decodifica data URL sem base64", async () => {
    const blob = dataUrlParaBlob("data:text/plain,abc%20def");
    expect(blob.type).toBe("text/plain");
    expect(new TextDecoder().decode(await blob.arrayBuffer())).toBe("abc def");
  });

  it("recusa anexo sem conteúdo", () => {
    expect(() => dataUrlParaBlob("data:text/plain")).toThrow("Anexo sem conteúdo.");
  });
});
