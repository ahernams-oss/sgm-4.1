import { cargoEhDiretorGeral } from "@/lib/permissoes";
// Aprovação dos lançamentos da Medição de Serviços de Obras.
// Todo lançamento nasce "Aguardando Aprovação" e só entra no valor medido depois de liberado
// por quem tem a permissão no perfil; a mesma regra é imposta por gatilho no banco.

export const PERMISSAO_APROVAR_MEDICAO = "medicoes.aprovar";
export const LANC_AGUARDANDO = "Aguardando Aprovação";
export const LANC_APROVADO = "Liberada";
export const LANC_REPROVADO = "Reprovada";

interface LancBase { id?: string; status?: string; valor_total?: number }

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export const aguardaAprovacao = (l: LancBase) => l.status === LANC_AGUARDANDO;
/** Lançamentos antigos (sem fluxo de aprovação) continuam valendo como medidos. */
export const contaComoMedido = (l: LancBase) => l.status !== LANC_AGUARDANDO && l.status !== LANC_REPROVADO;

/** Valor medido, percentual e situação da medição, somando apenas lançamentos liberados. */
export function totaisMedicao(contratado: number, lancamentos: LancBase[]) {
  const medido = r2(lancamentos.filter(contaComoMedido).reduce((s, l) => s + num(l.valor_total), 0));
  const total = num(contratado);
  const percentual = total > 0 ? (medido / total) * 100 : 0;
  return {
    valor_total_medido: medido,
    percentual_medido: percentual,
    status: total > 0 && medido >= r2(total) ? "Concluída" : "Em Andamento",
  };
}

/** Liberado + aguardando aprovação: é o que limita um novo lançamento ao valor contratado. */
export function valorComprometido(lancamentos: LancBase[]): number {
  return r2(lancamentos.filter((l) => l.status !== LANC_REPROVADO).reduce((s, l) => s + num(l.valor_total), 0));
}

export interface DecisaoLancamento { decisao: "aprovar" | "reprovar"; por: string; em: string; motivo?: string }

/** Devolve a lista com o lançamento decidido, ou null quando ele não está aguardando aprovação. */
export function decidirLancamento<T extends LancBase>(lancamentos: T[], id: string, d: DecisaoLancamento): T[] | null {
  const alvo = lancamentos.find((l) => l.id === id);
  if (!alvo || !aguardaAprovacao(alvo)) return null;
  return lancamentos.map((l) => l.id !== id ? l : d.decisao === "aprovar"
    ? { ...l, status: LANC_APROVADO, aprovado_por: d.por, aprovado_em: d.em }
    : { ...l, status: LANC_REPROVADO, reprovado_por: d.por, reprovado_em: d.em, motivo_reprovacao: (d.motivo ?? "").trim() });
}

export interface DadosAvisoMedicao {
  cliente: string; numeroMedicao: number; numeroLancamento: number; descricao: string;
  contrato?: string; ordemCompra?: number | null; fornecedor?: string | null;
  valor: number; percentual: number; lancadoPor?: string; observacao?: string;
}

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Texto enviado ao grupo de WhatsApp do cliente quando uma medição é lançada. */
export function mensagemMedicaoLancada(d: DadosAvisoMedicao): string {
  const linhas: (string | null)[] = [
    "*MEDIÇÃO LANÇADA — AGUARDANDO APROVAÇÃO*",
    "",
    `Cliente / Obra: ${d.cliente}`,
    `Medição: Nº ${d.numeroMedicao} — lançamento #${d.numeroLancamento}`,
    d.contrato ? `Contrato: ${d.contrato}` : null,
    d.ordemCompra ? `Ordem de Compra: ${d.ordemCompra}` : null,
    `Serviço: ${d.descricao}`,
    d.fornecedor ? `Fornecedor: ${d.fornecedor}` : null,
    `Valor lançado: ${moeda(d.valor)} (${d.percentual.toFixed(2).replace(".", ",")}% do contrato)`,
    `Lançado por: ${d.lancadoPor || "Não identificado"}`,
    d.observacao?.trim() ? `Observação: ${d.observacao.trim()}` : null,
    "",
    "Aguardando aprovação no SGM.",
  ];
  return linhas.filter((l) => l !== null).join("\n");
}

/**
 * Telefones dos usuários ativos com cargo Diretor Geral Lasant, avisados a cada medição
 * lançada além do grupo do cliente. Telefones repetidos ou vazios não geram envio.
 */
export function telefonesDiretoresGerais(
  usuarios: { cargoId: string; telefone: string; ativo?: boolean }[],
  cargos: { id: string; nome: string }[],
): string[] {
  const diretores = new Set(cargos.filter((c) => cargoEhDiretorGeral(c.nome)).map((c) => c.id));
  const vistos = new Set<string>();
  const telefones: string[] = [];
  for (const u of usuarios) {
    if (u.ativo === false || !diretores.has(u.cargoId)) continue;
    const digitos = (u.telefone || "").replace(/\D/g, "");
    if (!digitos || vistos.has(digitos)) continue;
    vistos.add(digitos);
    telefones.push(u.telefone.trim());
  }
  return telefones;
}
