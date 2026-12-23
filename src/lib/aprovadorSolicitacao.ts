/** Quem aprovou a SS: a aprovação mais recente registrada no histórico. */
export interface AprovacaoSolicitacao { nome: string; data: string }

export function aprovadorDaSolicitacao(
  historico: { situacao?: string; usuario?: string; data?: string }[] | null | undefined,
): AprovacaoSolicitacao | null {
  const aprovacoes = (historico || []).filter(h => h.situacao === "Aprovada" && (h.usuario || "").trim());
  if (!aprovacoes.length) return null;
  const ultima = aprovacoes.reduce((a, b) => (new Date(b.data || 0).getTime() >= new Date(a.data || 0).getTime() ? b : a));
  return { nome: (ultima.usuario || "").trim(), data: ultima.data || "" };
}
