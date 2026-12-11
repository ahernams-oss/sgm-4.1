interface ItemTabela {
  codSco?: string;
  codigo?: string;
  descricao: string;
  valorTotal: number;
}
interface CatalogoTabela { codSco: string; descricaoSco: string; tipo: string }

// Saved budget items lack a table field: resolve only unique catalog matches.
export function agruparItensPorTabela<T extends ItemTabela>(itens: readonly T[], catalogo: readonly CatalogoTabela[]) {
  const porCodigo = new Map<string, CatalogoTabela[]>();
  for (const entrada of catalogo) {
    const correspondentes = porCodigo.get(entrada.codSco) ?? [];
    correspondentes.push(entrada);
    porCodigo.set(entrada.codSco, correspondentes);
  }
  const grupos = new Map<string, { tabela: string; itens: T[]; centavos: number }>();
  for (const item of itens) {
    const correspondentes = porCodigo.get(item.codSco || item.codigo || "") ?? [];
    const mesmaDescricao = correspondentes.filter(s => s.descricaoSco === item.descricao);
    const tipos = [...new Set((mesmaDescricao.length ? mesmaDescricao : correspondentes).map(s => s.tipo).filter(Boolean))];
    const tabela = tipos.length === 1 ? (tipos[0] ?? "Sem tabela identificada") : "Sem tabela identificada";
    const grupo = grupos.get(tabela) ?? { tabela, itens: [], centavos: 0 };
    grupo.itens.push(item);
    const valor = Number(item.valorTotal || 0);
    grupo.centavos += Number.isFinite(valor) ? Math.round(valor * 100) : 0;
    grupos.set(tabela, grupo);
  }
  const ordem = ["SINAPI", "SCO", "EMOP", "Mao-de-obra"];
  const prioridade = (tabela: string) => tabela === "Sem tabela identificada" ? Number.MAX_SAFE_INTEGER : (ordem.indexOf(tabela) < 0 ? ordem.length : ordem.indexOf(tabela));
  return [...grupos.values()].sort((a, b) => prioridade(a.tabela) - prioridade(b.tabela))
    .map(({ tabela, itens: itensGrupo, centavos }) => ({ tabela, itens: itensGrupo, subtotal: centavos / 100 }));
}