import { describe, expect, it } from "vitest";
import { ERRO_AUTORIZACAO_PROPRIA, ERRO_CREDENCIAIS_SUPERVISOR, ERRO_SEM_PERMISSAO_AUTORIZAR, motivoRecusaAutorizacao } from "../autorizacaoFinanceira";

describe("autorização de ajuste financeiro", () => {
  it("aceita outro usuário com senha correta e permissão no perfil", () => {
    expect(motivoRecusaAutorizacao({ credenciaisValidas: true, mesmoUsuario: false, temPermissao: true })).toBeNull();
  });
  it("recusa login válido sem a permissão no perfil", () => {
    expect(motivoRecusaAutorizacao({ credenciaisValidas: true, mesmoUsuario: false, temPermissao: false })).toBe(ERRO_SEM_PERMISSAO_AUTORIZAR);
  });
  it("quem tem a permissão pode autorizar o próprio ajuste", () => {
    expect(motivoRecusaAutorizacao({ credenciaisValidas: true, mesmoUsuario: true, temPermissao: true })).toBeNull();
  });
  it("quem não tem a permissão não autoriza o próprio ajuste", () => {
    expect(motivoRecusaAutorizacao({ credenciaisValidas: true, mesmoUsuario: true, temPermissao: false })).toBe(ERRO_SEM_PERMISSAO_AUTORIZAR);
  });
  it("com a autorização própria desligada, exige outra pessoa", () => {
    expect(motivoRecusaAutorizacao({ credenciaisValidas: true, mesmoUsuario: true, temPermissao: true }, false)).toBe(ERRO_AUTORIZACAO_PROPRIA);
  });
  it("com senha errada não revela se o usuário tem a permissão", () => {
    expect(motivoRecusaAutorizacao({ credenciaisValidas: false, mesmoUsuario: false, temPermissao: true })).toBe(ERRO_CREDENCIAIS_SUPERVISOR);
  });
});
