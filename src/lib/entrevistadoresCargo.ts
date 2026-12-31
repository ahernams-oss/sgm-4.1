// "Quem entrevista" do cargo aceita vários funcionários. A lista fica em cargos.entrevistadores;
// os campos antigos (um único entrevistador) continuam gravados com o primeiro da lista para
// que cadastros e leituras anteriores sigam valendo.

export interface EntrevistadorCargo { id: string; nome: string }

interface CargoComEntrevistadores {
  entrevistadores?: EntrevistadorCargo[] | null;
  entrevistadorFuncionarioId?: string | null;
  entrevistadorNome?: string | null;
}

/** Entrevistadores do cargo, sem repetição; cargo antigo com um só entrevistador devolve esse um. */
export function entrevistadoresDoCargo(cargo: CargoComEntrevistadores | null | undefined): EntrevistadorCargo[] {
  if (!cargo) return [];
  const lista = Array.isArray(cargo.entrevistadores) ? cargo.entrevistadores : [];
  const vistos = new Set<string>();
  const saida: EntrevistadorCargo[] = [];
  for (const e of lista) {
    const id = String(e?.id ?? "").trim();
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    saida.push({ id, nome: String(e?.nome ?? "").trim() });
  }
  if (saida.length === 0 && cargo.entrevistadorFuncionarioId) {
    saida.push({ id: cargo.entrevistadorFuncionarioId, nome: (cargo.entrevistadorNome ?? "").trim() });
  }
  return saida;
}

/** Nomes para exibição ("A, B e C"); vazio quando não há entrevistador com nome. */
export function nomesEntrevistadores(lista: { nome: string }[]): string {
  const nomes = lista.map((e) => e.nome.trim()).filter(Boolean);
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
