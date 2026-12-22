import { describe, expect, it } from "vitest";
import { dataCertificado, erroEnvioCertificado } from "@/lib/certificadosFuncionario";

const pdf = { tamanho: 200_000, tipo: "application/pdf" };

describe("envio de certificado pelo funcionário", () => {
  it("aceita curso com nome e arquivo em PDF ou imagem", () => {
    expect(erroEnvioCertificado({ titulo: "NR-10", arquivo: pdf })).toBeNull();
    expect(erroEnvioCertificado({ titulo: "NR-35", arquivo: { tamanho: 1000, tipo: "image/jpeg" } })).toBeNull();
  });
  it("exige o nome do curso", () => {
    expect(erroEnvioCertificado({ titulo: "   ", arquivo: pdf })).toBe("Informe o nome do curso.");
  });
  it("exige o arquivo anexado", () => {
    expect(erroEnvioCertificado({ titulo: "NR-10", arquivo: null })).toBe("Anexe o arquivo do certificado.");
  });
  it("recusa arquivo que não é PDF nem imagem", () => {
    expect(erroEnvioCertificado({ titulo: "NR-10", arquivo: { tamanho: 1000, tipo: "application/zip" } })).toMatch(/PDF ou imagem/);
  });
  it("recusa arquivo maior que 5 MB", () => {
    expect(erroEnvioCertificado({ titulo: "NR-10", arquivo: { tamanho: 5 * 1024 * 1024 + 1, tipo: "application/pdf" } })).toMatch(/5 MB/);
  });
  it("mostra a data de conclusão sem mudar o dia", () => {
    expect(dataCertificado("2026-03-01")).toBe("01/03/2026");
    expect(dataCertificado(null)).toBe("—");
  });
});
