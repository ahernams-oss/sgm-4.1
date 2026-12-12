/**
 * Link do relatório de férias enviado por e-mail.
 *
 * O link vale 60 dias, mas não é uma assinatura do storage: ele aponta para uma
 * rota do próprio sistema, que confere a cada abertura se o registro continua
 * ativo e dentro do prazo. Assim o acesso pode ser cortado a qualquer momento.
 */

export const VALIDADE_LINK_DIAS = 60;

/** Token aleatório, imprevisível, usado como credencial do link. */
export function tokenDoRelatorio(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Data de expiração do link, contada a partir de agora. */
export function expiraEmDoRelatorio(agora = Date.now()): string {
  return new Date(agora + VALIDADE_LINK_DIAS * 86_400_000).toISOString();
}

/** Endereço do link, servido pelo próprio sistema. */
export function urlDoRelatorio(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/api/public/relatorio-ferias/${token}`;
}

/**
 * O link só serve o arquivo enquanto o registro estiver ativo e dentro do prazo.
 * Desativar o registro corta o acesso na hora.
 */
export function linkAindaValido(
  link: { ativo: boolean; expira_em: string } | null,
  agora = Date.now(),
): boolean {
  if (!link || !link.ativo) return false;
  const expira = Date.parse(link.expira_em);
  return Number.isFinite(expira) && expira > agora;
}
