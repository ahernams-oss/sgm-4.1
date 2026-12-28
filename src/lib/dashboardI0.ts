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

/** Conta registros de I0, não itens do catálogo; códigos ambíguos não recebem uma tabela arbitrária. */
export function resumirI0(items: readonly RegistroI0[], catalogo: readonly CadastroTabela[]): ResumoI0[] {
  const tabelasPorCodigo = new Map<string, Set<string>>();
  for (const item of catalogo) {
    const codigo = item.codSco.trim().toUpperCase();
    const tabelas = tabelasPorCodigo.get(codigo) ?? new Set<string>();
    const tipo = item.tipo.trim().toUpperCase();
    // Os itens LST importados no catálogo SCO têm sua própria opção de apresentação.
    const tabela = tipo === "SCO" && /^LST\d+$/.test(codigo) ? "LST" : tipo === "MAO-DE-OBRA" ? TABELA_MAO_OBRA_I0 : tipo;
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