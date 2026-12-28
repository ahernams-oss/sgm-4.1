/**
 * Reenvio de requisição de compras recusada: as correções do solicitante e a volta para
 * "Enviada" formam um único registro, gravado de uma vez. Gravar a correção e o status em
 * duas etapas fazia a segunda sobrescrever os itens corrigidos com a versão antiga.
 */
export const STATUS_REENVIO = "Enviada" as const;
export const OBSERVACAO_REENVIO = "Requisição corrigida e reenviada";

interface Reenviavel {
  status: string;
  historicoStatus: { status: string; dataHora: string; usuario: string; observacao: string }[];
}

export function aplicarReenvio<T extends Reenviavel>(atual: T, correcoes: Partial<Omit<T, "status" | "historicoStatus">>, usuario: string, agora: string): T {
  return {
    ...atual,
    ...correcoes,
    status: STATUS_REENVIO,
    historicoStatus: [...atual.historicoStatus, { status: STATUS_REENVIO, dataHora: agora, usuario, observacao: OBSERVACAO_REENVIO }],
  };
}
