// Regra da aprovação direta de uma Solicitação de Serviço, igual à da tela "Aprovar SS em Lote":
// a SS passa a Aprovada e nasce uma O.S. Aberta com a prioridade correspondente.
import { avaliarLimiteAprovacao } from "./limiteAprovacao";

export const SITUACAO_AGUARDANDO = "Aguardando aprovação";
export const PRIORIDADES_SS = ["Normal", "Urgente", "Emergencial"] as const;
export type PrioridadeSS = (typeof PRIORIDADES_SS)[number];

export type EntradaHistorico = { situacao: string; data: string; usuario: string };

export interface SolicitacaoParaAprovar {
  id: string;
  numero: number | null;
  situacao: string | null;
  cliente_id: string | null;
  cliente_nome: string | null;
  local_id: string | null;
  local_descricao: string | null;
  pavimento_id: string | null;
  pavimento_descricao: string | null;
  setor_id: string | null;
  setor_descricao: string | null;
  descricao_servicos: string | null;
  solicitante_nome: string | null;
  historico: unknown;
}

export interface AprovadorSS {
  id: string;
  nome: string | null;
  matricula: string | null;
  ramal: string | null;
  telefone: string | null;
  limite_aprovacao_os: number | null;
}

export function prioridadeDaOs(prioridade: PrioridadeSS): string {
  if (prioridade === "Emergencial") return "A: IMEDIATA";
  if (prioridade === "Urgente") return "B: URGENTE";
  return "C: NORMAL";
}

/** Motivo que impede a aprovação, ou null quando ela pode seguir. */
export function bloqueioAprovacaoSS(
  situacao: string | null,
  temPermissao: boolean,
  limite: number | null | undefined,
): string | null {
  if (!temPermissao) return "Seu perfil não possui permissão para aprovar solicitações de serviço.";
  // Aprovação direta não tem orçamento: basta possuir algum limite, como no lote do SGM.
  if (avaliarLimiteAprovacao(0, limite) !== "permitido") {
    return "Você não possui limite de aprovação de Ordens/Solicitações de Serviço.";
  }
  if (situacao !== SITUACAO_AGUARDANDO) return "Esta solicitação não está mais aguardando aprovação.";
  return null;
}

export function dadosAprovacaoSS(
  ss: SolicitacaoParaAprovar,
  aprovador: AprovadorSS,
  prioridade: PrioridadeSS,
  ressalva: string,
  agora: Date,
) {
  const usuario = aprovador.nome || "Sistema";
  const data = agora.toISOString();
  const anterior = Array.isArray(ss.historico) ? (ss.historico as EntradaHistorico[]) : [];
  const texto = ressalva.trim();
  return {
    solicitacao: {
      situacao: "Aprovada",
      prioridade,
      ressalva_aprovacao: texto,
      historico: [...anterior, { situacao: "Aprovada", data, usuario }],
    },
    ordem: {
      solicitacao_id: ss.id,
      solicitacao_numero: ss.numero,
      cliente_id: ss.cliente_id,
      cliente_nome: ss.cliente_nome,
      local_id: ss.local_id,
      local_descricao: ss.local_descricao,
      pavimento_id: ss.pavimento_id,
      pavimento_descricao: ss.pavimento_descricao,
      setor_id: ss.setor_id,
      setor_descricao: ss.setor_descricao,
      descricao_servicos: ss.descricao_servicos,
      solicitante: ss.solicitante_nome,
      matricula: aprovador.matricula || "",
      ramal: aprovador.ramal || "",
      telefone: aprovador.telefone || "",
      prioridade: prioridadeDaOs(prioridade),
      ressalva_aprovacao: texto,
      situacao: "Aberta",
      historico: [{ situacao: "Aberta", data, usuario }],
      operador_id: aprovador.id,
      operador_nome: aprovador.nome || "",
    },
  };
}
