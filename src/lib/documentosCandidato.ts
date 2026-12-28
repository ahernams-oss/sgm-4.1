/**
 * Aprovar, reprovar ou reabrir documentos e a ficha do candidato exige esta permissão
 * do perfil. Ver e baixar os documentos depende apenas do acesso a Processos Seletivos.
 * A mesma chave é conferida no servidor (portal-api) e por gatilho no banco.
 */
export const PERMISSAO_APROVAR_DOCUMENTOS = "processos_seletivos.aprovar_documentos";

export const MSG_SEM_PERMISSAO_DOCUMENTOS =
  "Seu perfil permite apenas visualizar e baixar os documentos do candidato.";
