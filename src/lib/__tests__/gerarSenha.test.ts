import { describe, expect, it } from "vitest";
import { gerarSenha, TAMANHO_SENHA_GERADA } from "../gerarSenha";
import { passwordSchema } from "../passwordPolicy";

describe("gerarSenha", () => {
  it("gera senhas de 10 caracteres aceitas pela política de senha", () => {
    expect(TAMANHO_SENHA_GERADA).toBe(10);
    for (let i = 0; i < 300; i++) {
      const senha = gerarSenha();
      expect(senha).toHaveLength(10);
      expect(passwordSchema.safeParse(senha).success).toBe(true);
      expect(senha).toMatch(/[a-z]/);
      expect(senha).not.toMatch(/[0O1lI\s]/);
    }
  });

  it("não repete a mesma senha a cada clique", () => {
    const senhas = new Set(Array.from({ length: 50 }, () => gerarSenha()));
    expect(senhas.size).toBe(50);
  });
});
