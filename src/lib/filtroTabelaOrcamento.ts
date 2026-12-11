type ItemCatalogo = { tipo: string; codSco: string; descricaoSco: string };

export function tabelasOrcamento(itens: readonly ItemCatalogo[]): string[] {
  return [...new Set(["SCO", "SINAPI", "EMOP", "Mao-de-obra", ...itens.map(item => item.tipo)].filter(Boolean))];
}

export function filtrarTabelaOrcamento<T extends ItemCatalogo>(itens: readonly T[], tabela: string, busca: string): T[] {
  const termo = busca.trim().toLowerCase();
  return itens.filter(item => (!tabela || item.tipo === tabela)
    && (!termo || item.codSco.toLowerCase().includes(termo) || item.descricaoSco.toLowerCase().includes(termo))).slice(0, 50);
}