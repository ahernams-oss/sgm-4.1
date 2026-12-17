import { describe, expect, it } from "vitest";
import { eventosDocumentosPortal, mensagemDocumentosPortal } from "./documentosPortal";

describe("avisos dos documentos do candidato", () => {
  it("inclui o número do processo e o candidato no aviso usado pelos dois portais", () => {
    expect(mensagemDocumentosPortal("Envio parcial de documentos: RG", "Candidato teste", { numero: 5, data_criacao: "16/12/2026" }))
      .toBe("*Processo Seletivo — Envio parcial de documentos: RG*\nProcesso seletivo Nº: 05-2026\nCandidato: Candidato teste");
  });
  it("preserva a data do aviso de conclusão", () => {
    expect(mensagemDocumentosPortal("Envio de documentos concluído pelo candidato", "Candidato teste", { numero: 40 }, "17/12/2026, 00:42:00"))
      .toContain("Processo seletivo Nº: 40\nCandidato: Candidato teste\nData: 17/12/2026, 00:42:00");
  });
  it("não inventa um número para processos antigos sem numeração", () => {
    expect(mensagemDocumentosPortal("Envio parcial de documentos", "Candidato teste", {}))
      .toContain("Processo seletivo Nº: Não informado");
  });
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