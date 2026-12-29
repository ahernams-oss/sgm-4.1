// Local e setores atendidos por uma atividade do Plano de Manutenção (cadastro de locais do cliente do plano).
export interface SetorPlano { pavimento_id: string; pavimento_descricao: string; setor_id: string; setor_descricao: string }

interface SetorCadastro { id: string; descricao: string; ativo?: boolean }
interface PavimentoCadastro { id: string; descricao: string; ativo?: boolean; setores?: SetorCadastro[] }
export interface LocalCadastro { id: string; descricao: string; pavimentos?: PavimentoCadastro[] }

const ordem = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true });

export const rotuloSetor = (s: SetorPlano) => (s.pavimento_descricao ? `${s.pavimento_descricao} — ${s.setor_descricao}` : s.setor_descricao);

/**
 * Setores que podem ser marcados no local escolhido: os ativos de pavimentos ativos, por pavimento e nome.
 * Setores já gravados na atividade continuam na lista mesmo se foram desativados depois, para não sumirem ao editar.
 */
export function setoresDoLocal(local: LocalCadastro | null | undefined, gravados: readonly SetorPlano[] = []): SetorPlano[] {
  const lista: SetorPlano[] = [];
  for (const p of local?.pavimentos ?? []) {
    if (p.ativo === false) continue;
    for (const s of p.setores ?? []) {
      if (s.ativo === false || !s.id) continue;
      lista.push({ pavimento_id: p.id, pavimento_descricao: p.descricao ?? "", setor_id: s.id, setor_descricao: s.descricao ?? "" });
    }
  }
  const ids = new Set(lista.map(s => s.setor_id));
  for (const g of gravados) if (g.setor_id && !ids.has(g.setor_id)) { lista.push(g); ids.add(g.setor_id); }
  return lista.sort((a, b) => ordem(a.pavimento_descricao, b.pavimento_descricao) || ordem(a.setor_descricao, b.setor_descricao));
}

/** Marca ou desmarca um setor, sem repetir. */
export function alternarSetor(selecionados: readonly SetorPlano[], setor: SetorPlano): SetorPlano[] {
  return selecionados.some(s => s.setor_id === setor.setor_id)
    ? selecionados.filter(s => s.setor_id !== setor.setor_id)
    : [...selecionados, setor];
}

/** Texto curto para a lista de atividades: "Bloco A • 3 setores". */
export function resumoLocalSetores(localDescricao: string | null | undefined, setores: readonly SetorPlano[] | null | undefined): string {
  const lista = setores ?? [];
  const primeiro = lista[0];
  const qtd = lista.length === 0 ? "" : lista.length === 1 && primeiro ? rotuloSetor(primeiro) : `${lista.length} setores`;
  return [localDescricao?.trim(), qtd].filter(Boolean).join(" • ");
}
