type Fabricante = { id: string; nome: string };
type VinculoFabricante = { grupo_id: string; fabricante_id: string };

export function fabricantesParaRequisicao<T extends Fabricante>(
  fabricantes: readonly T[],
  vinculos: readonly VinculoFabricante[],
  grupoId: string,
): T[] {
  const ids = new Set(vinculos.filter(v => grupoId && v.grupo_id === grupoId).map(v => v.fabricante_id));
  return fabricantes
    .filter(f => ids.size === 0 || ids.has(f.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}