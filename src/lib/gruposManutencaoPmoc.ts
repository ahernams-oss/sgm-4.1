/** Grupos de manutenção da Biblioteca de Rotinas do PMOC: regras de cadastro (sem acesso a dados). */
export interface GrupoManutencaoPmoc { id: string; nome: string; descricao: string; }

export const SEM_GRUPO = "__sem_grupo__";

const chave = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Mensagem do problema no nome do grupo, ou null quando pode ser salvo. O nome não pode repetir outro grupo (sem diferenciar acentos nem maiúsculas). */
export function erroNomeGrupo(nome: string, grupos: GrupoManutencaoPmoc[], editandoId?: string | null): string | null {
  const c = chave(nome);
  if (!c) return "Informe o nome do grupo.";
  if (grupos.some(g => g.id !== editandoId && chave(g.nome) === c)) return "Já existe um grupo com esse nome.";
  return null;
}

/** Quantas rotinas da biblioteca pertencem a cada grupo. */
export function rotinasPorGrupo(rotinas: { grupoId?: string | null }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rotinas) if (r.grupoId) m.set(r.grupoId, (m.get(r.grupoId) ?? 0) + 1);
  return m;
}
