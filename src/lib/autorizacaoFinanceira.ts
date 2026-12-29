/**
 * Autorização de supervisor para editar lançamentos de Contas a Pagar/Receber e prorrogar títulos.
 * Só autoriza quem tem esta permissão no perfil (ou cargo de acesso total); a conferência é feita no servidor.
 */
export const PERMISSAO_AUTORIZAR_AJUSTE = "financeiro.autorizacao.ajuste";

/** Regra do dono do sistema: quem tem a permissão pode autorizar o próprio ajuste com a própria senha. */
export const AUTORIZACAO_PROPRIA_PERMITIDA = true;

export const ERRO_CREDENCIAIS_SUPERVISOR = "E-mail ou senha do supervisor inválidos.";
export const ERRO_AUTORIZACAO_PROPRIA = "A autorização precisa ser dada por outro usuário, não por quem está fazendo o ajuste.";
export const ERRO_SEM_PERMISSAO_AUTORIZAR = "Este usuário não tem permissão no perfil para autorizar ajustes financeiros.";

export interface ConferenciaSupervisor {
  /** Usuário ativo encontrado e senha correta. */
  credenciaisValidas: boolean;
  /** O supervisor informado é o próprio usuário que está fazendo o ajuste. */
  mesmoUsuario: boolean;
  temPermissao: boolean;
}

/** Motivo da recusa, ou null quando a autorização vale. A senha é conferida antes de revelar qualquer outra coisa. */
export function motivoRecusaAutorizacao(c: ConferenciaSupervisor, permiteProprio = AUTORIZACAO_PROPRIA_PERMITIDA): string | null {
  if (!c.credenciaisValidas) return ERRO_CREDENCIAIS_SUPERVISOR;
  if (c.mesmoUsuario && !permiteProprio) return ERRO_AUTORIZACAO_PROPRIA;
  if (!c.temPermissao) return ERRO_SEM_PERMISSAO_AUTORIZAR;
  return null;
}
