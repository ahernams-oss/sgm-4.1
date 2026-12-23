import { contextoEstavel } from "@/lib/contextoEstavel";
import { createContext, useContext, ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAll, insertRow, updateRow } from "@/lib/supabaseHelper";
import { useProviderGate, useActivateProvider } from "@/lib/providerGate";
import { useAuth } from "@/contexts/AuthContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { cotacaoVigenteDaRequisicao, statusRequisicaoDaCotacao } from "@/lib/statusCotacaoRequisicao";
import { lerSolicitacaoRetorno, observacaoRetorno, STATUS_DESTINO_RETORNO, type SolicitacaoRetorno } from "@/lib/retornoCotacao";
import { subtotalItensProposta } from "@/lib/itensPropostaCotacao";

export type StatusCotacao = "Em Andamento" | "Aguardando Aprovação" | "Revisão de Confirmação" | "Finalizada" | "Cancelada";

export interface ItemCotacaoFornecedor {
  itemId: string; descricao: string; quantidade: number; unidadeMedida: string;
  precoUnitario: number; prazoEntrega: string; observacao: string;
  /** Item não fornecido; opcional para preservar propostas antigas. */
  naoTem?: boolean;
}
export interface PropostaFornecedor {
  id: string; fornecedorId: string; fornecedorNome: string;
  condicaoPagamento: string; prazoEntrega: string; validadeProposta: string;
  observacao: string; itens: ItemCotacaoFornecedor[]; valorTotal: number;
  valorFrete?: number; valorOperacao?: number; valorSeguro?: number;
}
export interface ItemVencedor { itemId: string; fornecedorId: string; fornecedorNome: string; }

export interface CotacaoCompras {
  id: string; requisicaoId: string; requisicaoNumero: number; numero: number;
  dataCriacao: string; comprador: string; status: StatusCotacao;
  propostas: PropostaFornecedor[]; fornecedorVencedorId: string;
  justificativaEscolha: string; itensVencedores: ItemVencedor[];
  /** Pedido pendente de retorno para Aguardando Aprovação, feito por quem não tem a permissão. */
  retornoSolicitacao?: SolicitacaoRetorno | null;
  /** Quem aprovou a cotação e quando; gravado pelo banco na aprovação, somente leitura na tela. */
  aprovadoPor?: string | null;
  aprovadoEm?: string | null;
}

interface CotacaoComprasContextType {
  cotacoes: CotacaoCompras[];
  addCotacao: (data: Omit<CotacaoCompras, "id" | "numero" | "dataCriacao" | "status" | "propostas" | "fornecedorVencedorId" | "justificativaEscolha" | "itensVencedores">) => Promise<CotacaoCompras | null>;
  addProposta: (cotacaoId: string, proposta: Omit<PropostaFornecedor, "id" | "valorTotal">) => void;
  updateProposta: (cotacaoId: string, propostaId: string, proposta: Omit<PropostaFornecedor, "id" | "valorTotal">) => void;
  removeProposta: (cotacaoId: string, propostaId: string) => void;
  submeterAprovacao: (cotacaoId: string) => void;
  aprovarCotacao: (cotacaoId: string, fornecedorVencedorId: string, justificativa: string, itensVencedores?: ItemVencedor[]) => void;
  finalizarCotacao: (cotacaoId: string, fornecedorVencedorId: string, justificativa: string, itensVencedores?: ItemVencedor[]) => void;
  /** Marca a cotação como Finalizada; com `requisicaoJaAtualizada`, não repete a mudança da requisição. */
  concluirRevisaoConfirmacao: (cotacaoId: string, opcoes?: { requisicaoJaAtualizada?: boolean }) => Promise<boolean>;
  cancelarCotacao: (cotacaoId: string) => void;
  solicitarRetornoAprovacao: (cotacaoId: string, motivo: string) => Promise<boolean>;
  /** Chamado depois que o servidor confirmou o retorno: recarrega e alinha a requisição. */
  registrarRetornoAprovacao: (cotacaoId: string, motivo: string) => Promise<void>;
  getCotacaoByRequisicao: (requisicaoId: string) => CotacaoCompras | undefined;
}

const CotacaoComprasContext = contextoEstavel<CotacaoComprasContextType | undefined>("CotacaoComprasContext:CotacaoComprasContext", undefined);
const QK = ["cotacoes_compras"] as const;

const rowToCotacao = (r: any): CotacaoCompras => ({
  id: r.id, requisicaoId: r.requisicao_id ?? "", requisicaoNumero: r.requisicao_numero ?? 0,
  numero: r.numero ?? 0, dataCriacao: r.data_criacao ?? "", comprador: r.comprador ?? "",
  status: r.status ?? "Em Andamento", propostas: r.propostas ?? [],
  fornecedorVencedorId: r.fornecedor_vencedor_id ?? "",
  justificativaEscolha: r.justificativa_escolha ?? "", itensVencedores: r.itens_vencedores ?? [],
  retornoSolicitacao: lerSolicitacaoRetorno(r.retorno_solicitacao),
  aprovadoPor: r.aprovado_por ?? null, aprovadoEm: r.aprovado_em ?? null,
});

const cotacaoToRow = (c: CotacaoCompras) => ({
  requisicao_id: c.requisicaoId, requisicao_numero: c.requisicaoNumero,
  numero: c.numero, data_criacao: c.dataCriacao, comprador: c.comprador,
  status: c.status, propostas: c.propostas as any,
  fornecedor_vencedor_id: c.fornecedorVencedorId,
  justificativa_escolha: c.justificativaEscolha, itens_vencedores: c.itensVencedores as any,
});

export function CotacaoComprasProvider({ children }: { children: ReactNode }) {
  const __active = useProviderGate("CotacaoCompras");
  const qc = useQueryClient();
  const { usuarioLogado } = useAuth();
  // Não ativa a carga de requisições em páginas que não usam compras.
  const { requisicoes, updateStatus } = useRequisicaoCompras(false);
  const { data: cotacoes = [] } = useQuery({
    enabled: __active,
    queryKey: QK,
    queryFn: async () => (await fetchAll("cotacoes_compras", "created_at")).map(rowToCotacao),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: QK });

  const saveAndReload = async (id: string, updated: CotacaoCompras) => {
    const anterior = cotacoes.find(c => c.id === id);
    await updateRow("cotacoes_compras", id, cotacaoToRow(updated));
    invalidate();

    if (!anterior || anterior.status === updated.status) return;
    const statusRequisicao = statusRequisicaoDaCotacao(updated.status);
    const requisicaoAtual = requisicoes.find(r => r.id === updated.requisicaoId);
    if (requisicaoAtual?.status === statusRequisicao) return;

    const cotacaoNumero = `COT-${String(updated.numero).padStart(4, "0")}`;
    const observacao = updated.status === "Cancelada"
      ? `${cotacaoNumero} cancelada; requisição liberada para nova cotação`
      : `${cotacaoNumero} alterada para ${updated.status}`;
    await updateStatus(updated.requisicaoId, statusRequisicao, usuarioLogado?.nome || "Comprador", observacao);
  };

  const addCotacao = async (data: Omit<CotacaoCompras, "id" | "numero" | "dataCriacao" | "status" | "propostas" | "fornecedorVencedorId" | "justificativaEscolha" | "itensVencedores">) => {
    // numero = 0 → o banco atribui o próximo número considerando todas as cotações,
    // inclusive as de clientes que este usuário não enxerga.
    const cot: CotacaoCompras = {
      ...data, id: "", numero: 0,
      dataCriacao: new Date().toISOString(), status: "Em Andamento",
      propostas: [], fornecedorVencedorId: "", justificativaEscolha: "", itensVencedores: [],
    };
    const criada = await insertRow("cotacoes_compras", cotacaoToRow(cot));
    const nova = criada ? rowToCotacao(criada) : null;
    // A nova cotação entra na lista na hora: quem navega até ela não cai na anterior cancelada.
    if (nova) {
      qc.setQueryData<CotacaoCompras[]>(QK, atual =>
        atual && !atual.some(c => c.id === nova.id) ? [...atual, nova] : atual);
    }
    invalidate();
    return nova;
  };

  const addProposta = async (cotacaoId: string, proposta: Omit<PropostaFornecedor, "id" | "valorTotal">) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c || c.status === "Finalizada" || c.status === "Cancelada") return;
    const valorTotal = subtotalItensProposta(proposta.itens)
      + (Number(proposta.valorFrete) || 0) + (Number(proposta.valorOperacao) || 0) + (Number(proposta.valorSeguro) || 0);
    const updated = { ...c, propostas: [...c.propostas, { ...proposta, id: crypto.randomUUID(), valorTotal }] };
    await saveAndReload(cotacaoId, updated);
  };

  const updateProposta = async (cotacaoId: string, propostaId: string, proposta: Omit<PropostaFornecedor, "id" | "valorTotal">) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c || c.status === "Finalizada" || c.status === "Cancelada") return;
    const valorTotal = subtotalItensProposta(proposta.itens)
      + (Number(proposta.valorFrete) || 0) + (Number(proposta.valorOperacao) || 0) + (Number(proposta.valorSeguro) || 0);
    const updated = { ...c, propostas: c.propostas.map(p => p.id === propostaId ? { ...proposta, id: propostaId, valorTotal } : p) };
    await saveAndReload(cotacaoId, updated);
  };

  const removeProposta = async (cotacaoId: string, propostaId: string) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c || c.status === "Finalizada" || c.status === "Cancelada") return;
    await saveAndReload(cotacaoId, { ...c, propostas: c.propostas.filter(p => p.id !== propostaId) });
  };

  const submeterAprovacao = async (cotacaoId: string) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c || c.status !== "Em Andamento") return;
    await saveAndReload(cotacaoId, { ...c, status: "Aguardando Aprovação" });
  };

  const aprovarCotacao = async (cotacaoId: string, fornecedorVencedorId: string, justificativa: string, itensVencedores?: ItemVencedor[]) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c) return;
    await saveAndReload(cotacaoId, { ...c, status: "Revisão de Confirmação", fornecedorVencedorId, justificativaEscolha: justificativa, itensVencedores: itensVencedores || [] });
  };

  const finalizarCotacao = async (cotacaoId: string, fornecedorVencedorId: string, justificativa: string, itensVencedores?: ItemVencedor[]) => {
    await aprovarCotacao(cotacaoId, fornecedorVencedorId, justificativa, itensVencedores);
  };

  const concluirRevisaoConfirmacao = async (cotacaoId: string, opcoes?: { requisicaoJaAtualizada?: boolean }) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c) return false;
    // Grava só o status: a cópia em memória pode estar desatualizada (aprovação e emissão
    // na mesma ação) e regravar a linha inteira apagaria o fornecedor vencedor.
    const salvo = await updateRow("cotacoes_compras", cotacaoId, { status: "Finalizada" });
    invalidate();
    if (!salvo) return false;
    if (opcoes?.requisicaoJaAtualizada) return true;
    const statusRequisicao = statusRequisicaoDaCotacao("Finalizada");
    if (requisicoes.find(r => r.id === c.requisicaoId)?.status !== statusRequisicao) {
      await updateStatus(c.requisicaoId, statusRequisicao, usuarioLogado?.nome || "Comprador",
        `COT-${String(c.numero).padStart(4, "0")} alterada para Finalizada`);
    }
    return true;
  };

  const cancelarCotacao = async (cotacaoId: string) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c) return;
    await saveAndReload(cotacaoId, { ...c, status: "Cancelada" });
  };

  const solicitarRetornoAprovacao = async (cotacaoId: string, motivo: string) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    if (!c || c.status !== "Revisão de Confirmação" || !usuarioLogado) return false;
    const solicitacao: SolicitacaoRetorno = {
      solicitanteId: usuarioLogado.id, solicitanteNome: usuarioLogado.nome,
      motivo: motivo.trim(), em: new Date().toISOString(),
    };
    // Grava somente a solicitação; o status só muda pelo usuário autorizado, com senha.
    const salvo = await updateRow("cotacoes_compras", cotacaoId, { retorno_solicitacao: solicitacao });
    invalidate();
    return salvo;
  };

  const registrarRetornoAprovacao = async (cotacaoId: string, motivo: string) => {
    const c = cotacoes.find(c => c.id === cotacaoId);
    invalidate();
    if (!c) return;
    await updateStatus(c.requisicaoId, statusRequisicaoDaCotacao(STATUS_DESTINO_RETORNO), usuarioLogado?.nome || "Comprador",
      observacaoRetorno(c.numero, motivo, c.retornoSolicitacao ?? null));
  };

  const getCotacaoByRequisicao = (requisicaoId: string) =>
    cotacaoVigenteDaRequisicao(cotacoes, requisicaoId) ?? cotacoes.find(c => c.requisicaoId === requisicaoId);

  return (
    <CotacaoComprasContext.Provider value={{ cotacoes, addCotacao, addProposta, updateProposta, removeProposta, submeterAprovacao, aprovarCotacao, finalizarCotacao, concluirRevisaoConfirmacao, cancelarCotacao, solicitarRetornoAprovacao, registrarRetornoAprovacao, getCotacaoByRequisicao }}>
      {children}
    </CotacaoComprasContext.Provider>
  );
}

export function useCotacaoCompras() {
  useActivateProvider("CotacaoCompras");
  const ctx = useContext(CotacaoComprasContext);
  if (!ctx) throw new Error("useCotacaoCompras must be used within CotacaoComprasProvider");
  return ctx;
}
