// Retorno da cotação de "Revisão de Confirmação" para "Aguardando Aprovação".
// Quem tem a permissão conclui com a própria senha; quem não tem apenas solicita.
export const PERMISSAO_RETORNO_APROVACAO = "cotacoes.status.retornar_aprovacao";
export const STATUS_ORIGEM_RETORNO = "Revisão de Confirmação";
export const STATUS_DESTINO_RETORNO = "Aguardando Aprovação";

export interface SolicitacaoRetorno {
  solicitanteId: string;
  solicitanteNome: string;
  motivo: string;
  em: string;
}

export type AcaoRetorno = "retornar" | "solicitar" | "indisponivel";

export function acaoRetornoCotacao(dados: { status: string; temOrdemCompra: boolean; podeRetornar: boolean }): AcaoRetorno {
  if (dados.status !== STATUS_ORIGEM_RETORNO || dados.temOrdemCompra) return "indisponivel";
  return dados.podeRetornar ? "retornar" : "solicitar";
}

export function lerSolicitacaoRetorno(bruto: unknown): SolicitacaoRetorno | null {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const o = bruto as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === "string" ? v : "");
  const solicitanteNome = texto(o["solicitanteNome"]);
  const em = texto(o["em"]);
  if (!solicitanteNome || !em) return null;
  return { solicitanteId: texto(o["solicitanteId"]), solicitanteNome, motivo: texto(o["motivo"]), em };
}

export function observacaoRetorno(cotacaoNumero: number, motivo: string, solicitacao: SolicitacaoRetorno | null): string {
  const numero = `COT-${String(cotacaoNumero).padStart(4, "0")}`;
  const pedido = solicitacao ? ` (solicitado por ${solicitacao.solicitanteNome})` : "";
  return `${numero} retornada para ${STATUS_DESTINO_RETORNO}${pedido}. Motivo: ${motivo.trim()}`;
}
