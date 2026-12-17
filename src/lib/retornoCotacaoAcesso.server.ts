// Confere, com a sessão do próprio usuário, a mesma regra que o banco aplica ao retorno da cotação.
import { PERMISSAO_RETORNO_APROVACAO } from "./retornoCotacao";

type Rpc = (fn: "has_module" | "current_usuario_id", args?: { _modulo: string }) => PromiseLike<{ data: unknown; error: unknown }>;

export type AcessoRetorno = { ok: true; usuarioId: string } | { ok: false; erro: string };

export const ERRO_SEM_PERMISSAO_RETORNO = "Seu perfil não possui permissão para retornar a cotação. Solicite o retorno a um usuário autorizado.";
export const ERRO_CONFERENCIA_RETORNO = "Não foi possível conferir sua permissão agora. Saia e entre novamente no SGM e tente de novo.";

export async function conferirAcessoRetorno(cliente: { rpc: Rpc }): Promise<AcessoRetorno> {
  const permissao = await cliente.rpc("has_module", { _modulo: PERMISSAO_RETORNO_APROVACAO });
  if (permissao.error) {
    console.error("[retorno-cotacao] falha ao conferir a permissão", permissao.error);
    return { ok: false, erro: ERRO_CONFERENCIA_RETORNO };
  }
  if (permissao.data !== true) return { ok: false, erro: ERRO_SEM_PERMISSAO_RETORNO };
  const usuario = await cliente.rpc("current_usuario_id");
  if (usuario.error || typeof usuario.data !== "string" || !usuario.data) {
    console.error("[retorno-cotacao] usuário do SGM não identificado", usuario.error);
    return { ok: false, erro: ERRO_CONFERENCIA_RETORNO };
  }
  return { ok: true, usuarioId: usuario.data };
}
