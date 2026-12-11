import { PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO } from "./permissoes";

/** Antes do envio (inclusive durante uma revisão), o valor exige a permissão específica. */
export function podeVisualizarValorOrcamento(
  situacao: string | null | undefined,
  permissaoAntesEnvio: boolean,
): boolean {
  return situacao !== "Orçamento Solicitado" || permissaoAntesEnvio;
}

export { PERMISSAO_VALOR_ORCAMENTO_ANTES_ENVIO };
