import type { ItemScoOrcamento } from "@/contexts/OrcamentosContext";
import type { ServicoEventualCatalogo } from "@/hooks/useServicosEventuaisContrato";
import { validarQuantidadeEventual, valoresEventuais } from "@/lib/servicosEventuais";

export interface ItemEventualOrcamento extends ItemScoOrcamento {
  eventualId: string;
  contratoId: string;
  saldoDisponivel: number;
}

export function ehEventualOrcamento(item: ItemScoOrcamento): item is ItemEventualOrcamento {
  return "eventualId" in item && typeof item.eventualId === "string" && Boolean(item.eventualId);
}

export function criarItemEventualOrcamento(item: ServicoEventualCatalogo, contratoId: string, quantidade: number): ItemEventualOrcamento {
  const erro = validarQuantidadeEventual(item.quantidade, quantidade);
  if (erro) throw new Error(erro);
  const valorUnitario = item.unitario_com_citl ?? valoresEventuais(1, item.preco_unitario, item.citl_percentual).unitarioComCitl;
  return {
    id: `eventual:${item.id}`, eventualId: item.id, contratoId, saldoDisponivel: item.quantidade,
    codSco: item.item, descricao: item.discriminacao, unidade: item.unidade,
    familia: item.grupo, quantidade, valorUnitario,
    valorTotal: valoresEventuais(quantidade, valorUnitario, 0).totalComCitl,
  };
}

export function alterarQuantidadeEventualOrcamento(item: ItemEventualOrcamento, quantidade: number): ItemEventualOrcamento {
  const erro = validarQuantidadeEventual(item.saldoDisponivel, quantidade);
  if (erro) throw new Error(erro);
  return { ...item, quantidade, valorTotal: valoresEventuais(quantidade, item.valorUnitario, 0).totalComCitl };
}