export const FILTRO_TIPO_OS_TODOS = "all";

export type TipoOsRegistro = {
  cod?: number | string | null;
  descricao?: string | null;
  sigla?: string | null;
} | null | undefined;

const normalizar = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/**
 * Diz se uma OS passa no filtro de Tipo de OS.
 * O filtro aceita o código ("1") ou a descrição ("Corretiva"),
 * ignorando acentos e maiúsculas. Sem filtro, tudo passa.
 */
export function correspondeTipoOs(tipoOs: TipoOsRegistro, filtro: string): boolean {
  if (!filtro || filtro === FILTRO_TIPO_OS_TODOS) return true;
  if (!tipoOs) return false;

  const alvo = normalizar(String(filtro));
  const cod = tipoOs.cod == null ? "" : String(tipoOs.cod).trim();
  if (cod && normalizar(cod) === alvo) return true;

  const descricao = tipoOs.descricao == null ? "" : String(tipoOs.descricao).trim();
  return !!descricao && normalizar(descricao) === alvo;
}
