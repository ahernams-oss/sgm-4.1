import type { CartaoCesta } from "./cestaNatal";

export interface CartaoPortalCesta extends CartaoCesta {
  id: string;
  campanha: string;
  enviadoEm: string;
  retiradoEm: string | null;
}

/** Selection is across the current filter, never just the visible page or phone list. */
export function cartoesSelecionadosPortal<T extends { id: string }>(filtrados: readonly T[], selecionados: ReadonlySet<string>): T[] {
  return filtrados.filter(cartao => selecionados.has(cartao.id));
}