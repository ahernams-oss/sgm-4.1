import { describe, expect, it } from "vitest";
import { candidatosComDocumentosAprovados } from "../documentosAprovadosCandidato";

const ana = { nome: "Ana", cpf: "111.222.333-44" };
const bia = { nome: "Bia", cpf: "55566677788" };

describe("candidatosComDocumentosAprovados", () => {
  it("marca o candidato quando todos os documentos estão aprovados", () => {
    const docs = [
      { cpf: "11122233344", status: "aprovado", processo_seletivo_id: "p1" },
      { cpf: "11122233344", status: "aprovado", processo_seletivo_id: "p1" },
    ];
    expect(candidatosComDocumentosAprovados("p1", [ana, bia], docs)).toEqual([ana]);
  });

  it("não marca com documento pendente ou reprovado", () => {
    for (const status of ["pendente", "reprovado"]) {
      const docs = [
        { cpf: "11122233344", status: "aprovado", processo_seletivo_id: "p1" },
        { cpf: "11122233344", status, processo_seletivo_id: "p1" },
      ];
      expect(candidatosComDocumentosAprovados("p1", [ana], docs)).toEqual([]);
    }
  });

  it("não marca quem ainda não enviou documento", () => {
    expect(candidatosComDocumentosAprovados("p1", [ana], [])).toEqual([]);
  });

  it("ignora documentos de outro processo seletivo", () => {
    const docs = [
      { cpf: "11122233344", status: "aprovado", processo_seletivo_id: "p1" },
      { cpf: "11122233344", status: "pendente", processo_seletivo_id: "p2" },
    ];
    expect(candidatosComDocumentosAprovados("p1", [ana], docs)).toEqual([ana]);
    expect(candidatosComDocumentosAprovados("p2", [ana], docs)).toEqual([]);
  });
});
