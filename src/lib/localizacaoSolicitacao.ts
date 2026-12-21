/**
 * Abertura de Solicitação de Serviços: Local, Pavimento e Setor são
 * obrigatórios, pois os relatórios de atuação agrupam por eles.
 * O banco repete a regra no gatilho sgm_validar_criacao_ss.
 */
export interface LocalizacaoSolicitacao {
  local_id?: string | null;
  pavimento_id?: string | null;
  setor_id?: string | null;
}

const vazio = (v?: string | null) => !v || !v.trim();

/** Nome do primeiro campo de localização em falta, na ordem da tela; null quando completo. */
export function localizacaoFaltante(f: LocalizacaoSolicitacao): "Local" | "Pavimento" | "Setor" | null {
  if (vazio(f.local_id)) return "Local";
  if (vazio(f.pavimento_id)) return "Pavimento";
  if (vazio(f.setor_id)) return "Setor";
  return null;
}
