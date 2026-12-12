import { cargoEhDiretorGeral } from "./permissoes";

export const podeEditarRessalvaOs = cargoEhDiretorGeral;

/** Omitir o campo evita sobrescrever uma ressalva alterada enquanto a janela estava aberta. */
export function ressalvaOsParaSalvar(nomeCargo: string | null | undefined, ressalva: string) {
  return podeEditarRessalvaOs(nomeCargo) ? { ressalva_aprovacao: ressalva } : {};
}