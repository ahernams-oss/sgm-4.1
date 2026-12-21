import { describe, expect, it } from "vitest";
import { erroSeguroEnvioSenha, mensagemSenhaInicial, telefoneValidoParaSenha } from "../senhaInicialWhatsapp";

describe("senha inicial por WhatsApp", () => {
  it("monta a mensagem com o primeiro nome, o e-mail e a senha", () => {
    const m = mensagemSenhaInicial({ nome: "  Ruth Maria Souza", email: " ruth@lasant.com.br ", senha: "Ab3#xyzKLM" });
    expect(m).toContain("Olá, Ruth.");
    expect(m).toContain("E-mail: ruth@lasant.com.br");
    expect(m).toContain("Senha inicial: Ab3#xyzKLM");
    expect(m).toContain("troque a senha no primeiro acesso");
  });

  it("sempre traz o endereço de acesso app.lasant.com.br", () => {
    const m = mensagemSenhaInicial({ nome: "", email: "a@lasant.com.br", senha: "Ab3#xyzKLM" });
    expect(m).toContain("Endereço de acesso: https://app.lasant.com.br");
    expect(m).not.toContain("reserva.lasant.com.br");
  });

  it("nunca repete a senha na mensagem de erro, mesmo que o provedor devolva o texto enviado", () => {
    const erro = new Error('PlugSend text [500]: {"text":"Senha inicial: Ab3#xyzKLM"}');
    expect(erroSeguroEnvioSenha(erro)).toBe("O WhatsApp recusou o envio (código 500).");
    expect(erroSeguroEnvioSenha(new Error("falha com Ab3#xyzKLM"))).not.toContain("Ab3#xyzKLM");
  });

  it("aceita só telefone de pessoa, nunca grupo", () => {
    expect(telefoneValidoParaSenha("+55 21 99999-0000")).toBe(true);
    expect(telefoneValidoParaSenha("(21) 99999-0000")).toBe(true);
    expect(telefoneValidoParaSenha("+55 ")).toBe(false);
    expect(telefoneValidoParaSenha("120363041234567890@g.us")).toBe(false);
    expect(telefoneValidoParaSenha("5521999990000-1612345678")).toBe(false);
  });
});
