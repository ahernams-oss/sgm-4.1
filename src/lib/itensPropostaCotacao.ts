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
