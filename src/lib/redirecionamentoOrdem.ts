/**
 * Redirecionamento de fornecedor na Revisão de Confirmação: a cotação guarda o
 * vencedor aprovado e a ordem guarda o fornecedor final e o motivo. Aqui os dois
 * são comparados para mostrar na ordem o que foi redirecionado.
 */
export const PREFIXO_REDIRECIONAMENTO = "Itens redirecionados na confirmação de valores: ";

export interface ItemRedirecionado {
  itemId: string;
  descricao: string;
  fornecedorOriginal: string;
  motivo: string;
}

interface OrdemParaRedirecionamento {
  fornecedorId: string;
  observacoes?: string | null;
  itens: { itemId: string; descricao: string }[];
}

interface CotacaoParaRedirecionamento {
  fornecedorVencedorId?: string | null;
  itensVencedores?: { itemId: string; fornecedorId: string; fornecedorNome: string }[] | null;
  propostas?: { fornecedorId: string; fornecedorNome: string }[] | null;
}

/** Lê o motivo de cada item no texto gravado na ordem: "Descrição (motivo); Descrição (motivo)". */
export function motivosRedirecionamento(observacoes: string | null | undefined, descricoes: string[]): Map<string, string> {
  const motivos = new Map<string, string>();
  const texto = observacoes ?? "";
  const inicio = texto.indexOf(PREFIXO_REDIRECIONAMENTO);
  if (inicio < 0) return motivos;
  const lista = texto.slice(inicio + PREFIXO_REDIRECIONAMENTO.length);
  const marcas = [...new Set(descricoes)]
    .map(descricao => ({ descricao, pos: lista.indexOf(`${descricao} (`) }))
    .filter(m => m.pos >= 0)
    .sort((a, b) => a.pos - b.pos);
  marcas.forEach((m, i) => {
    const fim = marcas[i + 1]?.pos ?? lista.length;
    const trecho = lista.slice(m.pos + m.descricao.length + 2, fim).replace(/;\s*$/, "").trim();
    motivos.set(m.descricao, trecho.endsWith(")") ? trecho.slice(0, -1).trim() : trecho);
  });
  return motivos;
}

/** Itens da ordem cujo fornecedor final difere do vencedor aprovado na cotação. */
export function itensRedirecionadosDaOrdem(
  ordem: OrdemParaRedirecionamento,
  cotacao: CotacaoParaRedirecionamento | null | undefined,
): ItemRedirecionado[] {
  if (!cotacao || !ordem.fornecedorId) return [];
  const vencedores = cotacao.itensVencedores ?? [];
  const vencedorUnicoId = cotacao.fornecedorVencedorId || "";
  const vencedorUnicoNome = (cotacao.propostas ?? []).find(p => p.fornecedorId === vencedorUnicoId)?.fornecedorNome ?? "";
  const motivos = motivosRedirecionamento(ordem.observacoes, ordem.itens.map(i => i.descricao));

  const resultado: ItemRedirecionado[] = [];
  for (const item of ordem.itens) {
    const doItem = vencedores.find(v => v.itemId === item.itemId);
    // Aprovação por item: só vale o vencedor daquele item; aprovação única: vale o vencedor da cotação.
    const originalId = vencedores.length > 0 ? (doItem?.fornecedorId ?? "") : vencedorUnicoId;
    const originalNome = vencedores.length > 0 ? (doItem?.fornecedorNome ?? "") : vencedorUnicoNome;
    if (!originalId || originalId === ordem.fornecedorId) continue;
    resultado.push({
      itemId: item.itemId,
      descricao: item.descricao,
      fornecedorOriginal: originalNome || "Fornecedor não identificado",
      motivo: motivos.get(item.descricao) ?? "",
    });
  }
  return resultado;
}
