// Ordem de Serviço Preventiva gerada a partir de uma atividade do Plano de Manutenção.
// A O.S. é uma ordem comum do cliente (tabela ordens_servico), do tipo Preventiva, com os itens da atividade.
import { valorItem, type ItemExecutado, type ItemPlano } from "@/lib/itensPlanoManutencao";
import { rotuloSetor, type SetorPlano } from "@/lib/localSetoresPlano";

export const TIPO_OS_PREVENTIVA = { cod: 2, descricao: "Preventiva", sigla: "P" } as const;
export const SITUACAO_OS_ABERTA = "Aberta";
export const SITUACAO_OS_EXECUTADA = "Executada";

interface PlanoOrigem { titulo: string; cliente_id: string; cliente_nome: string }
export interface AtividadeOrigem {
  id: string; descricao: string; prioridade?: string | null; proxima_execucao?: string | null;
  equipamento_nome?: string | null; checklist?: Array<{ descricao: string }> | null;
  itens?: ItemPlano[] | null; local_id?: string | null; local_descricao?: string | null;
  setores?: SetorPlano[] | null; os_id?: string | null; os_numero?: number | null;
}
interface UsuarioOrigem { id?: string | null; nome?: string | null; matricula?: string | null; ramal?: string | null; telefone?: string | null }
export interface MaterialOsPlano {
  id: string; codigo: string; descricao: string; unidade: string;
  valorUnitario: number; quantidade: number; valorTotal: number;
}

/** Dia civil no Brasil (AAAA-MM-DD), para a data não virar com o fuso do aparelho. */
export function diaBrasil(agora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/** Prioridade do plano convertida para a escala da O.S. */
export function prioridadeOs(prioridade: string | null | undefined): string {
  const p = (prioridade ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (p === "critica") return "A: IMEDIATA";
  if (p === "alta") return "B: URGENTE";
  return "C: NORMAL";
}

/** Itens da atividade no formato dos itens da O.S.; quantidade zerada não entra. */
export function materiaisOs(itens: ReadonlyArray<ItemPlano> | null | undefined, quantidade: (i: ItemPlano) => number = (i) => i.quantidade): MaterialOsPlano[] {
  return (itens ?? []).flatMap((i) => {
    const qtd = Number(quantidade(i)) || 0;
    if (qtd <= 0) return [];
    return [{
      id: i.id, codigo: i.codigo, descricao: i.descricao, unidade: i.unidade,
      valorUnitario: Number(i.valorUnitario) || 0, quantidade: qtd, valorTotal: valorItem(i.valorUnitario, qtd),
    }];
  });
}

export const temOsAberta = (a: { os_id?: string | null }) => !!(a.os_id ?? "").trim();

/** Atividades que ainda precisam de O.S. e as que já têm uma em aberto. */
export function separarPorOs<T extends { os_id?: string | null }>(atividades: readonly T[]): { semOs: T[]; comOs: T[] } {
  return { semOs: atividades.filter((a) => !temOsAberta(a)), comOs: atividades.filter(temOsAberta) };
}

function descricaoServicos(plano: PlanoOrigem, a: AtividadeOrigem): string {
  const setores = a.setores ?? [];
  const checklist = (a.checklist ?? []).map((c) => c.descricao?.trim()).filter(Boolean);
  return [
    `Manutenção preventiva — Plano: ${plano.titulo}`,
    a.descricao,
    a.equipamento_nome ? `Equipamento: ${a.equipamento_nome}` : "",
    setores.length > 1 ? `Setores: ${setores.map(rotuloSetor).join("; ")}` : "",
    checklist.length > 0 ? `Checklist:\n${checklist.map((c) => `- ${c}`).join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

/** Linha da O.S. Preventiva (colunas de ordens_servico) para a atividade; o número é dado pelo banco. */
export function ordemPreventivaDaAtividade(p: {
  plano: PlanoOrigem; atividade: AtividadeOrigem; bdi: number; usuario?: UsuarioOrigem | null; agora: Date;
}) {
  const { plano, atividade: a, usuario, agora } = p;
  const setores = a.setores ?? [];
  const unico = setores.length === 1 ? setores[0] : undefined;
  const nome = usuario?.nome || "Sistema";
  return {
    cliente_id: plano.cliente_id, cliente_nome: plano.cliente_nome,
    situacao: SITUACAO_OS_ABERTA,
    tipo_os: { ...TIPO_OS_PREVENTIVA },
    data_inicio: (a.proxima_execucao ?? "").slice(0, 10) || diaBrasil(agora),
    prioridade: prioridadeOs(a.prioridade),
    solicitante: nome, matricula: usuario?.matricula || "", ramal: usuario?.ramal || "", telefone: usuario?.telefone || "",
    local_id: a.local_id || "", local_descricao: a.local_descricao || "",
    pavimento_id: unico?.pavimento_id ?? "", pavimento_descricao: unico?.pavimento_descricao ?? "",
    setor_id: unico?.setor_id ?? "",
    setor_descricao: unico ? unico.setor_descricao : setores.length > 1 ? `${setores.length} setores` : "",
    descricao_servicos: descricaoServicos(plano, a),
    materiais: materiaisOs(a.itens),
    bdi: Number(p.bdi) || 0,
    operador_id: usuario?.id || "", operador_nome: nome,
    historico: [{ situacao: SITUACAO_OS_ABERTA, data: agora.toISOString(), usuario: nome }],
  };
}

/**
 * Alterações da O.S. quando a execução da atividade é registrada: quantidades executadas, conclusão e situação Executada.
 * Só uma O.S. ainda Aberta é alterada; as demais (já executada, validada, cancelada…) ficam como estão.
 */
export function conclusaoOsPreventiva(
  os: { situacao?: string | null; historico?: unknown; fotos?: unknown },
  exec: { itens: ReadonlyArray<ItemExecutado>; data: string; descricao: string; usuario?: string | null; agora: Date; fotos?: Array<{ id: string; url: string }> },
) {
  if ((os.situacao ?? "") !== SITUACAO_OS_ABERTA) return null;
  const historico = Array.isArray(os.historico) ? os.historico : [];
  const fotos = Array.isArray(os.fotos) ? os.fotos : [];
  return {
    materiais: materiaisOs(exec.itens, (i) => (i as ItemExecutado).quantidadeExecutada),
    descricao_conclusao: exec.descricao,
    data_termino: exec.data.slice(0, 10),
    situacao: SITUACAO_OS_EXECUTADA,
    historico: [...historico, { situacao: SITUACAO_OS_EXECUTADA, data: exec.agora.toISOString(), usuario: exec.usuario || "Sistema" }],
    fotos: [...fotos, ...(exec.fotos ?? [])],
  };
}
