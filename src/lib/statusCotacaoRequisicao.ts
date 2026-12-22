import type { StatusCotacao } from "@/contexts/CotacaoComprasContext";
import type { StatusRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";

const STATUS_REQUISICAO_POR_COTACAO = {
  "Em Andamento": "Em Cotação",
  "Aguardando Aprovação": "Aguardando Aprovação",
  "Revisão de Confirmação": "Aprovada",
  Finalizada: "Pedido Emitido",
  // Cancelar a cotação não cancela a necessidade de compra: a RCS pode ser cotada novamente.
  Cancelada: "Enviada",
} as const satisfies Record<StatusCotacao, StatusRequisicaoCompras>;

export function statusRequisicaoDaCotacao(status: StatusCotacao): StatusRequisicaoCompras {
  return STATUS_REQUISICAO_POR_COTACAO[status];
}

/**
 * Cotação que ainda vale para a requisição. Uma cotação cancelada fica só no histórico
 * e não impede abrir outra para a mesma RCS.
 */
export function cotacaoVigenteDaRequisicao<T extends { requisicaoId: string; status: StatusCotacao }>(
  cotacoes: T[],
  requisicaoId: string,
): T | undefined {
  return cotacoes.find(c => c.requisicaoId === requisicaoId && c.status !== "Cancelada");
}
