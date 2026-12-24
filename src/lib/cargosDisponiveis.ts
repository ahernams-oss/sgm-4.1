/**
 * Cargos oferecidos nas listas de escolha (ex.: Requisição de Pessoal).
 * Cargo desabilitado sai da lista; o cargo já gravado no registro em edição
 * permanece para que o registro antigo continue mostrando o seu cargo.
 */
export function cargosDisponiveis<T extends { id: string; ativo?: boolean }>(
  cargos: readonly T[],
  cargoAtualId?: string | null,
): T[] {
  return cargos.filter((c) => c.ativo !== false || (!!cargoAtualId && c.id === cargoAtualId));
}
