import { describe, expect, it } from "vitest";
import { TELEFONE_NOVO_CANDIDATO, telefoneNovoCandidato } from "../telefoneNovoCandidato";

describe("telefone do novo candidato", () => {
  it("inicia com +55 antes do DDD", () => {
    expect(TELEFONE_NOVO_CANDIDATO).toBe("+55 ");
  });
  it("não salva o prefixo sozinho como telefone", () => {
    expect(telefoneNovoCandidato(TELEFONE_NOVO_CANDIDATO)).toBe("");
  });
  it("preserva o telefone preenchido com DDD", () => {
    expect(telefoneNovoCandidato("+55 (21) 99999-1234")).toBe("+55 (21) 99999-1234");
  });
});