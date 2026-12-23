/**
 * Recadastramento de funcionários: uma campanha única, aberta e encerrada por quem tem a
 * permissão própria no perfil. O funcionário envia pelo Portal do Colaborador enquanto a
 * campanha está aberta e dentro do prazo; ao concluir, o envio dele trava. Documento
 * recusado pelo RH reabre o envio para ele reenviar.
 */
export const BUCKET_RECADASTRAMENTO = "funcionarios-recadastramento";
export const PERMISSAO_RECADASTRAMENTO = "funcionarios.recadastramento";
export const TAMANHO_MAXIMO_RECADASTRAMENTO = 10 * 1024 * 1024;

export interface CampanhaRecadastramento {
  id: string;
  titulo: string;
  prazo: string | null;
  status: "aberta" | "encerrada";
  aberta_por?: string | null;
  aberta_em?: string | null;
  encerrada_por?: string | null;
  encerrada_em?: string | null;
}

export type StatusEnvioRecadastramento = "em_andamento" | "concluido";
export type StatusDocumentoRecadastramento = "pendente" | "aprovado" | "recusado";

export interface DocumentoRecadastramento {
  id: string;
  campanha_id?: string;
  tipo_documento: string;
  arquivo_nome: string;
  arquivo_path?: string;
  status: StatusDocumentoRecadastramento;
  observacao: string | null;
  revisado_por?: string | null;
  revisado_em?: string | null;
  created_at: string;
}

/** Dia de hoje no Brasil (AAAA-MM-DD); o prazo vale até o fim desse dia. */
export function hojeBrasil(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/** A campanha recebe envios enquanto está aberta e o prazo, quando existe, não venceu. */
export function campanhaAceitaEnvio(campanha: Pick<CampanhaRecadastramento, "status" | "prazo"> | null | undefined, hoje: string): boolean {
  if (!campanha || campanha.status !== "aberta") return false;
  return !campanha.prazo || hoje <= campanha.prazo;
}

/** Mensagem do que impede o funcionário de enviar ou excluir documentos; null quando está liberado. */
export function motivoBloqueioEnvio(
  campanha: Pick<CampanhaRecadastramento, "status" | "prazo"> | null | undefined,
  statusEnvio: StatusEnvioRecadastramento | null | undefined,
  hoje: string,
): string | null {
  if (!campanha) return "Não há recadastramento aberto no momento.";
  if (campanha.status !== "aberta") return "O recadastramento foi encerrado pelo RH.";
  if (campanha.prazo && hoje > campanha.prazo) return "O prazo do recadastramento terminou.";
  if (statusEnvio === "concluido") return "Você já concluiu o envio. Para alterar, procure o RH.";
  return null;
}

/** Tipos com documento recusado e nenhum envio mais novo do mesmo tipo. */
export function tiposComRecusaEmAberto(docs: Pick<DocumentoRecadastramento, "tipo_documento" | "status" | "created_at">[]): string[] {
  const ultimo = new Map<string, Pick<DocumentoRecadastramento, "status" | "created_at">>();
  for (const d of docs) {
    const atual = ultimo.get(d.tipo_documento);
    if (!atual || d.created_at > atual.created_at) ultimo.set(d.tipo_documento, d);
  }
  return [...ultimo].filter(([, d]) => d.status === "recusado").map(([tipo]) => tipo);
}

/** Mensagem do que impede concluir o envio; null quando pode concluir. */
export function erroConclusaoRecadastramento(docs: Pick<DocumentoRecadastramento, "tipo_documento" | "status" | "created_at">[]): string | null {
  if (docs.length === 0) return "Envie ao menos um documento antes de concluir.";
  const recusados = tiposComRecusaEmAberto(docs);
  if (recusados.length) return `Reenvie os documentos recusados antes de concluir: ${recusados.join(", ")}.`;
  return null;
}

export type SituacaoRecadastramento = "nao_iniciado" | "em_andamento" | "pendencia" | "aguardando" | "aprovado";

export const SITUACOES_RECADASTRAMENTO: { value: SituacaoRecadastramento; label: string }[] = [
  { value: "nao_iniciado", label: "Não iniciado" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "pendencia", label: "Com documento recusado" },
  { value: "aguardando", label: "Aguardando conferência" },
  { value: "aprovado", label: "Aprovado" },
];
export const rotuloSituacaoRecadastramento = (s: SituacaoRecadastramento) =>
  SITUACOES_RECADASTRAMENTO.find(x => x.value === s)?.label ?? s;

export interface ResumoEnvioRecadastramento {
  status: StatusEnvioRecadastramento;
  total: number; pendentes: number; aprovados: number; recusados: number;
}

/** Situação do funcionário na campanha, a partir do envio dele e da conferência dos documentos. */
export function situacaoRecadastramento(envio: ResumoEnvioRecadastramento | null | undefined): SituacaoRecadastramento {
  if (!envio) return "nao_iniciado";
  if (envio.status !== "concluido") return envio.recusados > 0 ? "pendencia" : "em_andamento";
  return envio.pendentes === 0 && envio.aprovados > 0 ? "aprovado" : "aguardando";
}
