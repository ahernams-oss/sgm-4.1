import { describe, expect, it, vi } from "vitest";
import { conferirAcessoRetorno, ERRO_CONFERENCIA_RETORNO, ERRO_SEM_PERMISSAO_RETORNO } from "../retornoCotacaoAcesso.server";

const cliente = (permissao: { data: unknown; error: unknown }, usuario: { data: unknown; error: unknown } = { data: "u-1", error: null }) => ({
  rpc: vi.fn(async (fn: string) => (fn === "has_module" ? permissao : usuario)),
});

describe("acesso ao retorno da cotação", () => {
  it("libera quem tem a permissão no perfil e identifica o usuário para a senha", async () => {
    const c = cliente({ data: true, error: null });
    expect(await conferirAcessoRetorno(c)).toEqual({ ok: true, usuarioId: "u-1" });
    expect(c.rpc).toHaveBeenCalledWith("has_module", { _modulo: "cotacoes.status.retornar_aprovacao" });
  });

  it("recusa quem não tem a permissão, sem buscar o usuário", async () => {
    const c = cliente({ data: false, error: null });
    expect(await conferirAcessoRetorno(c)).toEqual({ ok: false, erro: ERRO_SEM_PERMISSAO_RETORNO });
    expect(c.rpc).toHaveBeenCalledTimes(1);
  });

  it("não chama de falta de permissão uma falha na conferência", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await conferirAcessoRetorno(cliente({ data: null, error: { message: "x" } }))).toEqual({ ok: false, erro: ERRO_CONFERENCIA_RETORNO });
    expect(await conferirAcessoRetorno(cliente({ data: true, error: null }, { data: null, error: null }))).toEqual({ ok: false, erro: ERRO_CONFERENCIA_RETORNO });
  });
});
