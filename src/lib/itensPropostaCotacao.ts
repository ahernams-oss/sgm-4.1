export interface ItemComDisponibilidade {
  quantidade: number;
  precoUnitario: number;
  /** Ausente em propostas antigas, que continuam sendo tratadas como disponíveis. */
  naoTem?: boolean;
}

/** Item marcado como "Não tem" ou com quantidade zerada: o fornecedor não fornece. */
export function itemIndisponivel(item: ItemComDisponibilidade): boolean {
  return item.naoTem === true || !(item.quantidade > 0);
}

/** Grava a quantidade zerada como "Não tem", sem preço, para as demais telas tratarem igual. */
export function normalizarItensProposta<T extends ItemComDisponibilidade>(itens: T[]): T[] {
  return itens.map(item => (itemIndisponivel(item) ? { ...item, naoTem: true, precoUnitario: 0 } : item));
}

export function propostaTemItemIndisponivel(itens: ItemComDisponibilidade[]): boolean {
  return itens.some(itemIndisponivel);
}

export function subtotalItensProposta(itens: ItemComDisponibilidade[]): number {
  return itens.reduce(
    (total, item) => total + (itemIndisponivel(item) ? 0 : item.precoUnitario * item.quantidade),
    0,
  );
}

export function validarItensProposta(itens: ItemComDisponibilidade[]): string | null {
  if (itens.length === 0 || itens.every(itemIndisponivel)) {
    return "Informe o preço de ao menos um item disponível.";
  }
  if (itens.some(item => !itemIndisponivel(item) && item.precoUnitario <= 0)) {
    return "Preencha o preço dos itens disponíveis, ou marque “Não tem” ou zere a quantidade.";
  }
  return null;
}

interface LinhaProposta extends ItemComDisponibilidade { itemId: string }
interface PropostaComItens { fornecedorId: string; itens: LinhaProposta[] }

/** O fornecedor ofertou o item: tem a linha, não marcou "Não tem" e informou preço. */
export function fornecedorOfertaItem(proposta: PropostaComItens | undefined, itemId: string): boolean {
  const linha = proposta?.itens.find(i => i.itemId === itemId);
  return !!linha && !itemIndisponivel(linha) && linha.precoUnitario > 0;
}

/** Itens da requisição que nenhum fornecedor ofertou: ficam fora da aprovação e da Ordem de Compra. */
export function itensSemOferta<T extends { id: string }>(itens: T[], propostas: PropostaComItens[]): T[] {
  return itens.filter(item => !propostas.some(p => fornecedorOfertaItem(p, item.id)));
}

export interface VencedoresAprovacao<T> {
  /** itemId -> fornecedorId, apenas dos itens que serão comprados. */
  vencedores: Record<string, string>;
  /** Item ofertado por alguém, mas sem fornecedor válido escolhido: impede a aprovação. */
  pendente: T | null;
  semOferta: T[];
}

/**
 * Confere a escolha de fornecedores de uma aprovação. Item que ninguém ofertou não bloqueia;
 * item ofertado precisa de um fornecedor escolhido que realmente o forneça.
 */
export function vencedoresDaAprovacao<T extends { id: string }>(
  itens: T[], propostas: PropostaComItens[], escolhidos: Record<string, string | undefined>,
): VencedoresAprovacao<T> {
  const semOferta = itensSemOferta(itens, propostas);
  const fora = new Set(semOferta.map(i => i.id));
  const vencedores: Record<string, string> = {};
  let pendente: T | null = null;
  for (const item of itens) {
    if (fora.has(item.id)) continue;
    const fornecedorId = escolhidos[item.id];
    if (fornecedorId && fornecedorOfertaItem(propostas.find(p => p.fornecedorId === fornecedorId), item.id)) {
      vencedores[item.id] = fornecedorId;
    } else if (!pendente) {
      pendente = item;
    }
  }
  return { vencedores, pendente, semOferta };
}
