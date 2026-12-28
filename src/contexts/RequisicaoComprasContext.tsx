import { contextoEstavel } from "@/lib/contextoEstavel";
import { type DestinoAgrupamento, formatarRcs, liberarItensAgrupados, marcarItensAgrupados, origensDaAgrupada, rotuloAgrupamento } from "@/lib/agrupamentoRequisicao";
import { aplicarReenvio } from "@/lib/reenvioRequisicao";
import { createContext, useContext, ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAll, insertRow, updateRow } from "@/lib/supabaseHelper";
import { useProviderGate, useActivateProvider } from "@/lib/providerGate";
import { useAuth } from "@/contexts/AuthContext";
import { filtrarClientesPermitidos } from "@/lib/acessoClientes";

export type StatusRequisicaoCompras =
  | "Rascunho" | "Enviada" | "Em Cotação" | "Aguardando Aprovação"
  | "Aprovada" | "Reprovada" | "Recusada" | "Pedido Emitido" | "Em Entrega"
  | "Recebida Parcial" | "Recebida" | "Concluída" | "Cancelada";

export type GrauUrgencia = "Baixa" | "Normal" | "Alta" | "Urgente";

export interface AnexoItemRequisicao { nome: string; tipo: string; base64: string; }
export interface ItemRequisicaoCompras {
  id: string; materialId: string; descricao: string; especificacaoTecnica: string;
  observacao: string; quantidade: number; unidadeMedida: string;
  fabricanteId?: string; fabricanteNome?: string;
  anexo?: AnexoItemRequisicao | null;
  /** Preenchidos quando a Inteligência de Compras leva o item para uma RC agrupada. */
  agrupadoEm?: string; agrupadoNumero?: number; agrupadoEmData?: string;
}
export interface HistoricoStatusCompras { status: StatusRequisicaoCompras; dataHora: string; usuario: string; observacao: string; }
export interface AnexoRequisicaoCompras { id: string; nome: string; tipo: string; base64: string; }

export interface RequisicaoCompras {
  id: string; numero: number; dataCriacao: string; solicitante: string;
  centroCusto: string; centroCustoNome: string; localEntrega: string;
  justificativa: string; urgencia: GrauUrgencia; prazoDesejado: string;
  status: StatusRequisicaoCompras; itens: ItemRequisicaoCompras[];
  anexos: AnexoRequisicaoCompras[]; historicoStatus: HistoricoStatusCompras[];
}

interface RequisicaoComprasContextType {
  requisicoes: RequisicaoCompras[];
  addRequisicao: (data: Omit<RequisicaoCompras, "id" | "numero" | "dataCriacao" | "status" | "historicoStatus">) => Promise<RequisicaoCompras | null>;
  updateRequisicao: (id: string, data: Partial<Omit<RequisicaoCompras, "id" | "numero" | "dataCriacao">>) => void;
  updateStatus: (id: string, status: StatusRequisicaoCompras, usuario: string, observacao?: string) => void;
  /** Grava as correções de uma RC recusada e a devolve para "Enviada" em uma única gravação. */
  reenviarRequisicao: (id: string, correcoes: Partial<Omit<RequisicaoCompras, "id" | "numero" | "dataCriacao" | "status" | "historicoStatus">>, usuario: string) => Promise<boolean>;
  cancelarRequisicao: (id: string, usuario: string, motivo: string) => void;
  /** Marca na RC de origem os itens levados para a RC agrupada e registra no histórico. */
  marcarAgrupamento: (id: string, escolhido: (item: ItemRequisicaoCompras) => boolean, destino: DestinoAgrupamento, usuario: string) => Promise<void>;
}

const RequisicaoComprasContext = contextoEstavel<RequisicaoComprasContextType | undefined>("RequisicaoComprasContext:RequisicaoComprasContext", undefined);
const QK = ["requisicoes_compras"] as const;

const rowToReq = (r: any): RequisicaoCompras => ({
  id: r.id, numero: r.numero ?? 0, dataCriacao: r.data_criacao ?? "",
  solicitante: r.solicitante ?? "", centroCusto: r.centro_custo ?? "",
  centroCustoNome: r.centro_custo_nome ?? "", localEntrega: r.local_entrega ?? "",
  justificativa: r.justificativa ?? "", urgencia: r.urgencia ?? "Baixa",
  prazoDesejado: r.prazo_desejado ?? "", status: r.status ?? "Enviada",
  itens: r.itens ?? [], anexos: r.anexos ?? [], historicoStatus: r.historico_status ?? [],
});

const reqToRow = (r: RequisicaoCompras) => ({
  numero: r.numero, data_criacao: r.dataCriacao, solicitante: r.solicitante,
  centro_custo: r.centroCusto, centro_custo_nome: r.centroCustoNome,
  local_entrega: r.localEntrega, justificativa: r.justificativa,
  urgencia: r.urgencia, prazo_desejado: r.prazoDesejado, status: r.status,
  itens: r.itens as any, anexos: r.anexos as any, historico_status: r.historicoStatus as any,
});

export function RequisicaoComprasProvider({ children }: { children: ReactNode }) {
  const __active = useProviderGate("RequisicaoCompras");
  const qc = useQueryClient();
  const { data: requisicoes = [] } = useQuery({
    enabled: __active,
    queryKey: QK,
    queryFn: async () => (await fetchAll("requisicoes_compras", "created_at")).map(rowToReq),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: QK });

  const addRequisicao = async (data: Omit<RequisicaoCompras, "id" | "numero" | "dataCriacao" | "status" | "historicoStatus">) => {
    const now = new Date().toISOString();
    // numero = 0 → o banco atribui o próximo número de forma atômica (índice único impede duplicidade)
    const req: RequisicaoCompras = {
      ...data, id: "", numero: 0, dataCriacao: now, status: "Enviada",
      historicoStatus: [{ status: "Enviada", dataHora: now, usuario: data.solicitante, observacao: "Solicitação criada" }],
    };
    const criada = await insertRow("requisicoes_compras", reqToRow(req));
    invalidate();
    // Devolve o registro gravado: o número definitivo só existe depois que o banco confirma.
    return criada ? rowToReq(criada) : null;
  };

  const updateRequisicao = async (id: string, data: Partial<Omit<RequisicaoCompras, "id" | "numero" | "dataCriacao">>) => {
    const current = requisicoes.find(r => r.id === id);
    if (!current || !["Rascunho", "Enviada", "Recusada"].includes(current.status)) return;
    const merged = { ...current, ...data };
    await updateRow("requisicoes_compras", id, reqToRow(merged));
    invalidate();
  };

  const updateStatus = async (id: string, status: StatusRequisicaoCompras, usuario: string, observacao = "") => {
    const current = requisicoes.find(r => r.id === id);
    if (!current) return;
    const updated = {
      ...current, status,
      historicoStatus: [...current.historicoStatus, { status, dataHora: new Date().toISOString(), usuario, observacao }],
    };
    await updateRow("requisicoes_compras", id, reqToRow(updated));
    invalidate();
  };

  const reenviarRequisicao: RequisicaoComprasContextType["reenviarRequisicao"] = async (id, correcoes, usuario) => {
    const current = requisicoes.find(r => r.id === id);
    if (!current || current.status !== "Recusada") return false;
    // Uma gravação só: em duas etapas, a troca de status regravava os itens antigos por cima da correção.
    const salvo = await updateRow("requisicoes_compras", id, reqToRow(aplicarReenvio(current, correcoes, usuario, new Date().toISOString())));
    invalidate();
    return salvo;
  };

  const marcarAgrupamento = async (id: string, escolhido: (item: ItemRequisicaoCompras) => boolean, destino: DestinoAgrupamento, usuario: string) => {
    const current = requisicoes.find(r => r.id === id);
    if (!current) return;
    const agora = new Date().toISOString();
    const itens = marcarItensAgrupados(current.itens, escolhido, destino, agora);
    const levados = itens.filter((i, idx) => i.agrupadoEm === destino.id && !current.itens[idx]?.agrupadoEm).length;
    if (levados === 0) return;
    const observacao = `${rotuloAgrupamento(itens)} pela Inteligência de Compras (${levados} de ${itens.length} item(ns) nesta operação)`;
    await updateRow("requisicoes_compras", id, reqToRow({
      ...current, itens,
      historicoStatus: [...current.historicoStatus, { status: current.status, dataHora: agora, usuario, observacao }],
    }));
    invalidate();
  };

  const cancelarRequisicao = async (id: string, usuario: string, motivo: string) => {
    const cancelada = requisicoes.find(r => r.id === id);
    await updateStatus(id, "Cancelada", usuario, motivo);
    if (!cancelada) return;
    // Cancelar a RC agrupada devolve os itens às RCs de origem, que voltam a poder ser cotadas.
    const agora = new Date().toISOString();
    for (const origem of origensDaAgrupada(requisicoes, id)) {
      await updateRow("requisicoes_compras", origem.id, reqToRow({
        ...origem, itens: liberarItensAgrupados(origem.itens, id),
        historicoStatus: [...origem.historicoStatus, { status: origem.status, dataHora: agora, usuario, observacao: `${formatarRcs(cancelada.numero)} (agrupada) foi cancelada: os itens voltaram para esta requisição` }],
      }));
    }
    invalidate();
  };

  return (
    <RequisicaoComprasContext.Provider value={{ requisicoes, addRequisicao, updateRequisicao, updateStatus, reenviarRequisicao, cancelarRequisicao, marcarAgrupamento }}>
      {children}
    </RequisicaoComprasContext.Provider>
  );
}

export function useRequisicaoCompras(activate: boolean = true) {
  useActivateProvider("RequisicaoCompras", activate);
  const { clientesPermitidosIds } = useAuth();
  const ctx = useContext(RequisicaoComprasContext);
  if (!ctx) throw new Error("useRequisicaoCompras must be used within RequisicaoComprasProvider");
  return { ...ctx, requisicoes: filtrarClientesPermitidos(ctx.requisicoes, clientesPermitidosIds, (r) => r.centroCusto) };
}
