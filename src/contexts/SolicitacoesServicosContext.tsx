import { contextoEstavel } from "@/lib/contextoEstavel";
// Solicitações de Serviços Context
import { createContext, useContext, ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { fetchAll, insertRow, updateRow, deleteRow } from "@/lib/supabaseHelper";
import { useProviderGate, useActivateProvider, useLoadGateAllowed } from "@/lib/providerGate";
import { useAuth } from "@/contexts/AuthContext";
import { filtrarClientesPermitidos } from "@/lib/acessoClientes";
import { entrouEmAprovacaoEmergencial } from "@/lib/notificacaoSSEmergencial";
import { notificarSSEmergencial, notificarSSSetorCritico } from "@/lib/notificacaoSSEmergencial.functions";
import { toast } from "sonner";

export interface HistoricoEntry {
  situacao: string;
  data: string;
  usuario: string;
}

export interface SolicitacaoServico {
  id: string; numero: number; tipo: string;
  clienteId: string; clienteNome: string;
  localId: string; localDescricao: string;
  pavimentoId: string; pavimentoDescricao: string;
  setorId: string; setorDescricao: string;
  equipamentoId: string; equipamentoNome: string;
  descricaoServicos: string; situacao: string; prioridade: string;
  observacoes: string; visitado: boolean; imagens: string[];
  createdAt: string; dataHoraSolicitacao: string;
  solicitanteId: string; solicitanteNome: string;
  historico: HistoricoEntry[];
  ressalvaAprovacao: string;
  programado?: boolean;
  dataInicioProgramado?: string;
  horaInicioProgramado?: string;
  impresso: boolean;
  impressoEm: string;
  impressoPor: string;
}

interface SolicitacoesServicosContextType {
  solicitacoes: SolicitacaoServico[];
  carregado: boolean;
  addSolicitacao: (d: any) => Promise<SolicitacaoServico>;
  updateSolicitacao: (id: string, d: any) => Promise<void>;
  deleteSolicitacao: (id: string) => Promise<void>;
  /** Recarrega a grade do banco (usado ao abrir a tela, sem precisar de F5) */
  refresh: () => Promise<void>;
}

const SolicitacoesServicosContext = contextoEstavel<SolicitacoesServicosContextType | undefined>("SolicitacoesServicosContext:SolicitacoesServicosContext", undefined);
const QK = ["solicitacoes_servicos"] as const;

const rowToSolicitacao = (r: any): SolicitacaoServico => ({
  id: r.id, numero: r.numero ?? 0, tipo: r.tipo ?? "Predial",
  clienteId: r.cliente_id ?? "", clienteNome: r.cliente_nome ?? "",
  localId: r.local_id ?? "", localDescricao: r.local_descricao ?? "",
  pavimentoId: r.pavimento_id ?? "", pavimentoDescricao: r.pavimento_descricao ?? "",
  setorId: r.setor_id ?? "", setorDescricao: r.setor_descricao ?? "",
  equipamentoId: r.equipamento_id ?? "", equipamentoNome: r.equipamento_nome ?? "",
  descricaoServicos: r.descricao_servicos ?? "",
  situacao: r.situacao ?? "Aguardando aprovação",
  prioridade: r.prioridade ?? "", observacoes: r.observacoes ?? "",
  visitado: r.visitado ?? false,
  imagens: Array.isArray(r.imagens) ? r.imagens : [],
  createdAt: r.created_at ?? "",
  dataHoraSolicitacao: r.data_hora_solicitacao ?? "",
  solicitanteId: r.solicitante_id ?? "",
  solicitanteNome: r.solicitante_nome ?? "",
  historico: Array.isArray(r.historico) ? r.historico : [],
  ressalvaAprovacao: r.ressalva_aprovacao ?? "",
  programado: r.programado ?? false,
  dataInicioProgramado: r.data_inicio_programado ?? "",
  horaInicioProgramado: r.hora_inicio_programado ?? "",
  impresso: !!r.impresso,
  impressoEm: r.impresso_em ?? "",
  impressoPor: r.impresso_por ?? "",
});

export function SolicitacoesServicosProvider({ children }: { children: ReactNode }) {
  const __active = useProviderGate("SolicitacoesServicos");
  const __loadOk = useLoadGateAllowed("SolicitacoesServicos");
  const qc = useQueryClient();
  const avisarAprovacao = useServerFn(notificarSSEmergencial);
  const avisarSetorCritico = useServerFn(notificarSSSetorCritico);
  const { data: solicitacoes = [], isFetched, isFetching } = useQuery({
    enabled: __active && __loadOk,
    queryKey: QK,
    queryFn: async () => (await fetchAll("solicitacoes_servicos", "numero")).map(rowToSolicitacao),
    staleTime: 5 * 60 * 1000, gcTime: 30 * 60 * 1000,
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: QK });

  const refresh = async () => {
    // Marca como desatualizado e recarrega se a grade estiver liberada;
    // se ainda exigir filtro, recarrega assim que o filtro for escolhido.
    await qc.invalidateQueries({ queryKey: QK, refetchType: "all" });
  };

  const addSolicitacao = async (d: any) => {
    const salva = await insertRow("solicitacoes_servicos", d);
    if (!salva?.id) throw new Error("Não foi possível salvar a solicitação.");
    const solicitacao = rowToSolicitacao(salva);
    // A pending/disabled list read must not hide the row returned by INSERT.
    await qc.cancelQueries({ queryKey: QK });
    qc.setQueryData<SolicitacaoServico[]>(QK, atual => [
      ...(atual ?? []).filter(s => s.id !== solicitacao.id), solicitacao,
    ]);
    invalidate();
    try {
      // The server checks the saved sector, not a critical flag from the browser.
      await avisarSetorCritico({ data: { solicitacaoId: salva.id } });
    } catch (erro) {
      toast.warning("Solicitação cadastrada, mas a verificação ou o aviso de setor crítico não foi confirmado.", {
        description: erro instanceof Error ? erro.message : "Confira a conexão do WhatsApp.",
        duration: 12000,
      });
    }
    return solicitacao;
  };
  const updateSolicitacao = async (id: string, d: any) => {
    const anterior = qc.getQueryData<SolicitacaoServico[]>(QK)?.find(s => s.id === id);
    const salvo = await updateRow("solicitacoes_servicos", id, d);
    if (!salvo) throw new Error("Não foi possível salvar a solicitação.");
    // Shared by direct approval, budget approval and batch approval.
    qc.setQueryData<SolicitacaoServico[]>(QK, atual => atual?.map(s => s.id === id
      ? {
          ...s,
          situacao: d.situacao ?? s.situacao,
          prioridade: d.prioridade ?? s.prioridade,
          ...(typeof d.programado === "boolean" ? {
            programado: d.programado,
            dataInicioProgramado: d.data_inicio_programado ?? "",
            horaInicioProgramado: d.hora_inicio_programado ?? "",
          } : {}),
        }
      : s));
    invalidate();
    if (entrouEmAprovacaoEmergencial(anterior, d)) {
      try {
        await avisarAprovacao({ data: { solicitacaoId: id } });
      } catch (erro) {
        toast.warning("Solicitação aprovada, mas o aviso de emergência não foi confirmado.", {
          description: erro instanceof Error ? erro.message : "Confira a conexão do WhatsApp.",
          duration: 12000,
        });
      }
    }
  };
  const deleteSolicitacao = async (id: string) => { await deleteRow("solicitacoes_servicos", id); invalidate(); };

  return (
    <SolicitacoesServicosContext.Provider value={{ solicitacoes, carregado: isFetched && !isFetching, addSolicitacao, updateSolicitacao, deleteSolicitacao, refresh }}>
      {children}
    </SolicitacoesServicosContext.Provider>
  );
}

export function useSolicitacoesServicos() {
  useActivateProvider("SolicitacoesServicos");
  const { clientesPermitidosIds } = useAuth();
  const ctx = useContext(SolicitacoesServicosContext);
  if (!ctx) throw new Error("useSolicitacoesServicos must be used within SolicitacoesServicosProvider");
  return { ...ctx, solicitacoes: filtrarClientesPermitidos(ctx.solicitacoes, clientesPermitidosIds, (s) => s.clienteId) };
}
