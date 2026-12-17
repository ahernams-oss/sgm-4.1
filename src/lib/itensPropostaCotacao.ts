export interface ItemComDisponibilidade {
  quantidade: number;
  precoUnitario: number;
  /** Ausente em propostas antigas, que continuam sendo tratadas como disponíveis. */
  naoTem?: boolean;
}

export function propostaTemItemIndisponivel(itens: ItemComDisponibilidade[]): boolean {
  return itens.some(item => item.naoTem === true);
}

export function subtotalItensProposta(itens: ItemComDisponibilidade[]): number {
  return itens.reduce(
    (total, item) => total + (item.naoTem === true ? 0 : item.precoUnitario * item.quantidade),
    0,
  );
}

export function validarItensProposta(itens: ItemComDisponibilidade[]): string | null {
  if (itens.length === 0 || itens.every(item => item.naoTem === true)) {
    return "Informe o preço de ao menos um item disponível.";
  }
  if (itens.some(item => item.naoTem !== true && item.precoUnitario <= 0)) {
    return "Preencha o preço dos itens disponíveis ou marque “Não tem”.";
  }
  return null;
}
