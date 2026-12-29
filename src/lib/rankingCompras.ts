/** Ranking de itens comprados: junta o mesmo item pela descrição e unidade (sem acento/maiúsculas). */
export type CriterioRanking = "valor" | "quantidade" | "pedidos";

export const REGISTROS_POR_PAGINA_RELATORIO = 20;

export interface LinhaItemCompra {
  pedidoId: string;
  codigo: string;
  descricao: string;
  unidade: string;
  tipo: string;
  quantidade: number;
  valor: number;
}

export interface ItemRanking {
  posicao: number;
  codigo: string;
  descricao: string;
  unidade: string;
  tipo: string;
  quantidade: number;
  valor: number;
  pedidos: number;
  /** Participação no valor total, de 0 a 100. */
  percentual: number;
}

const normalizar = (s: string) =>
  (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();

export function rankingItens(linhas: LinhaItemCompra[], criterio: CriterioRanking): ItemRanking[] {
  const grupos = new Map<string, Omit<ItemRanking, "posicao" | "pedidos" | "percentual"> & { centavos: number; pedidos: Set<string> }>();
  for (const l of linhas) {
    const chave = `${normalizar(l.descricao)}|${normalizar(l.unidade)}`;
    let g = grupos.get(chave);
    if (!g) {
      g = { codigo: l.codigo || "-", descricao: (l.descricao || "Item").trim(), unidade: l.unidade || "-", tipo: l.tipo, quantidade: 0, valor: 0, centavos: 0, pedidos: new Set() };
      grupos.set(chave, g);
    }
    if (g.codigo === "-" && l.codigo && l.codigo !== "-") g.codigo = l.codigo;
    g.quantidade += Number(l.quantidade) || 0;
    g.centavos += Math.round((Number(l.valor) || 0) * 100);
    g.pedidos.add(l.pedidoId);
  }
  const lista = Array.from(grupos.values()).map((g) => ({
    codigo: g.codigo, descricao: g.descricao, unidade: g.unidade, tipo: g.tipo,
    quantidade: g.quantidade, valor: g.centavos / 100, pedidos: g.pedidos.size,
  }));
  const total = lista.reduce((s, x) => s + x.valor, 0);
  lista.sort((a, b) =>
    b[criterio] - a[criterio] || b.valor - a.valor || a.descricao.localeCompare(b.descricao, "pt-BR"));
  return lista.map((x, i) => ({ ...x, posicao: i + 1, percentual: total ? (x.valor / total) * 100 : 0 }));
}
