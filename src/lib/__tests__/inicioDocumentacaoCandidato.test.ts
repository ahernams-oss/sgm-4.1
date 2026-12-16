import { describe, expect, it } from "vitest";
import { iniciouDocumentacaoCandidato } from "../inicioDocumentacaoCandidato";

describe("início de documentação", () => {
  it("não considera o cadastro nem uma lista vazia de documentos como início", () => {
    expect(iniciouDocumentacaoCandidato({ cpf: "12345678901", documentos: [{ entregue: false }] }, new Set())).toBe(false);
  });
  it("reconhece ficha em rascunho, documento ou termo registrado pelo CPF", () => {
    expect(iniciouDocumentacaoCandidato({ cpf: "123.456.789-01" }, new Set(["12345678901"]))).toBe(true);
    expect(iniciouDocumentacaoCandidato({ cpf: "99999999999" }, new Set(["12345678901"]))).toBe(false);
    expect(iniciouDocumentacaoCandidato({}, new Set([""]))).toBe(false);
  });
  it("reconhece o aceite e anexos leves do portal por link sem exigir conclusão", () => {
    expect(iniciouDocumentacaoCandidato({ lgpdAceite: true }, new Set())).toBe(true);
    expect(iniciouDocumentacaoCandidato({ documentos: [{ anexo: { nome: "RG.pdf" } }] }, new Set())).toBe(true);
    expect(iniciouDocumentacaoCandidato({ portalConcluidoEm: "2026-12-16" }, new Set())).toBe(true);
  });
});