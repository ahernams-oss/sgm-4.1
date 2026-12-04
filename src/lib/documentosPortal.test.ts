import { describe, expect, it } from "vitest";
import { eventosDocumentosPortal } from "./documentosPortal";

describe("avisos dos documentos do candidato", () => {
  it("avisa o envio parcial mesmo com apenas um documento", () => {
    expect(eventosDocumentosPortal({ documentos: [] }, { documentos: [{ nome: "RG", anexo: { base64: "arquivo-rg" } }, { nome: "CPF" }] })).toEqual(["Envio parcial de documentos: RG"]);
  });
  it("avisa separadamente quando o candidato conclui", () => {
    expect(eventosDocumentosPortal({}, { portalConcluidoEm: "2026-12-04T22:09:00Z" })).toEqual(["Envio de documentos concluído pelo candidato"]);
  });
  it("não avisa de novo ao salvar o mesmo documento ou remover anexo", () => {
    const doc = { nome: "RG", anexo: { base64: "arquivo-rg" } };
    expect(eventosDocumentosPortal({ documentos: [doc] }, { documentos: [doc] })).toEqual([]);
    expect(eventosDocumentosPortal({ documentos: [doc] }, { documentos: [{ nome: "RG" }] })).toEqual([]);
  });
});