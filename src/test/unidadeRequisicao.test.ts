import { describe, expect, it } from "vitest";
import { clienteIdDaUnidade } from "@/lib/unidadeRequisicao";

const clientes = [
  { id: "c1", nome: "Ministério da Gestão e da Inovação em Serviços Públicos - MGI" },
  { id: "c2", nome: "FUNDAÇÃO OSWALDO CRUZ - FIOCRUZ" },
  { id: "c3", nome: "Homônimo" },
  { id: "c4", nome: "Homônimo" },
];

describe("clienteIdDaUnidade", () => {
  it("a contratação grava o ID do cliente a partir do nome da unidade", () => {
    expect(clienteIdDaUnidade("FUNDAÇÃO OSWALDO CRUZ - FIOCRUZ", clientes)).toBe("c2");
  });
  it("aceita grafia antiga da unidade", () => {
    expect(clienteIdDaUnidade("ministerio da gestao e da inovacao em servicos publicos -MGI", clientes)).toBe("c1");
  });
  it("aceita unidade que já é o ID", () => {
    expect(clienteIdDaUnidade("c1", clientes)).toBe("c1");
  });
  it("sem cliente único não devolve vínculo", () => {
    expect(clienteIdDaUnidade("Homônimo", clientes)).toBe("");
    expect(clienteIdDaUnidade("Inexistente", clientes)).toBe("");
    expect(clienteIdDaUnidade("", clientes)).toBe("");
  });
});
