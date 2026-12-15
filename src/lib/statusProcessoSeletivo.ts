export type StatusProcessoSeletivo = "em_andamento" | "liberacao" | "concluido" | "cancelado";

interface CandidatoStatus {
  contratacaoFinalizada?: boolean | null;
  etapaAtual?: string | null;
}

/** A requisição de pessoal vinculada foi cancelada. */
export function requisicaoCancelada(statusRequisicao?: string | null): boolean {
  return (statusRequisicao ?? "").trim().toLowerCase() === "cancelada";
}

/**
 * Status exibido do processo seletivo. Uma contratação já finalizada prevalece;
 * fora isso, o cancelamento da requisição vinculada encerra o processo.
 */
export function statusProcessoSeletivo(
  candidatos: readonly CandidatoStatus[] | null | undefined,
  statusRequisicao?: string | null,
): StatusProcessoSeletivo {
  const lista = candidatos ?? [];
  if (lista.some((c) => c.contratacaoFinalizada)) return "concluido";
  if (requisicaoCancelada(statusRequisicao)) return "cancelado";
  if (lista.some((c) => c.etapaAtual === "liberacao")) return "liberacao";
  return "em_andamento";
}

export const ROTULOS_STATUS_PROCESSO: Record<StatusProcessoSeletivo, string> = {
  em_andamento: "Em andamento",
  liberacao: "Em liberação",
  concluido: "Concluído",
  cancelado: "Cancelado",
};
