type RegistroI0 = { codSco: string; mes: number; ano: number };
type CadastroTabela = { codSco: string; tipo: string };

export interface ResumoI0 {
  tabela: string;
  mes: number;
  ano: number;
  quantidade: number;
}

/** Nome de apresentação da tabela de mão de obra; o catálogo guarda o tipo "Mao-de-obra". */
export const TABELA_MAO_OBRA_I0 = "Mão de obra";

/** Tabelas do filtro: as que têm registros de I0 mais Mão de obra, sempre disponível. */
export function tabelasFiltroI0(resumo: readonly ResumoI0[]): string[] {
  return [...new Set([...resumo.map(r => r.tabela), TABELA_MAO_OBRA_I0])].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Tabela de apresentação de um item do catálogo: LST e Mão de obra são nomes de exibição, sem alterar o cadastro. */
export function tabelaDoItemCatalogo(codSco: string, tipo: string): string {
  const codigo = codSco.trim().toUpperCase();
  const t = tipo.trim().toUpperCase();
  return t === "SCO" && /^LST\d+$/.test(codigo) ? "LST" : t === "MAO-DE-OBRA" ? TABELA_MAO_OBRA_I0 : t;
}

/** Tabelas oferecidas no cadastro de I0: as fixas mais qualquer outra existente no catálogo. */
export function tabelasCatalogoI0(catalogo: readonly CadastroTabela[]): string[] {
  const fixas = ["SCO", "SINAPI", "EMOP", "LST", TABELA_MAO_OBRA_I0];
  const outras = [...new Set(catalogo.map(i => tabelaDoItemCatalogo(i.codSco, i.tipo)))].filter(t => t && !fixas.includes(t)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...fixas, ...outras];
}

/** Itens do catálogo de uma tabela, um por código. */
export function itensDaTabelaI0<T extends CadastroTabela>(catalogo: readonly T[], tabela: string): T[] {
  const vistos = new Set<string>();
  return catalogo.filter(i => {
    if (!i.codSco || tabelaDoItemCatalogo(i.codSco, i.tipo) !== tabela || vistos.has(i.codSco)) return false;
    vistos.add(i.codSco);
    return true;
  });
}

/** Conta registros de I0, não itens do catálogo; códigos ambíguos não recebem uma tabela arbitrária. */
export function resumirI0(items: readonly RegistroI0[], catalogo: readonly CadastroTabela[]): ResumoI0[] {
  const tabelasPorCodigo = new Map<string, Set<string>>();
  for (const item of catalogo) {
    const codigo = item.codSco.trim().toUpperCase();
    const tabelas = tabelasPorCodigo.get(codigo) ?? new Set<string>();
    // Os itens LST importados no catálogo SCO têm sua própria opção de apresentação.
    const tabela = tabelaDoItemCatalogo(item.codSco, item.tipo);
    if (tabela) tabelas.add(tabela);
    tabelasPorCodigo.set(codigo, tabelas);
  }
  const resumo = new Map<string, ResumoI0>();
  for (const item of items) {
    const tabelas = tabelasPorCodigo.get(item.codSco.trim().toUpperCase());
    const tabela = tabelas?.size === 1 ? [...tabelas][0] : "Tabela não identificada";
    const key = JSON.stringify([tabela, item.mes, item.ano]);
    const linha = resumo.get(key);
    if (linha) linha.quantidade++;
    else resumo.set(key, { tabela, mes: item.mes, ano: item.ano, quantidade: 1 });
  }
  return [...resumo.values()].sort((a, b) => b.ano - a.ano || b.mes - a.mes || a.tabela.localeCompare(b.tabela, "pt-BR"));
}