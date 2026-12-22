// Regra de "menor preço por item" usada na Aprovação em Lote e na Aprovação SMART.
// Fica em um só lugar para as duas telas escolherem sempre o mesmo fornecedor.

interface ItemProposta { itemId: string; precoUnitario: number; naoTem?: boolean }
interface PropostaBase { fornecedorId: string; fornecedorNome: string; itens: ItemProposta[] }
interface CotacaoBase { requisicaoNumero: number; propostas: PropostaBase[] }
interface RequisicaoBase {
  numero: number; centroCusto: string; centroCustoNome: string;
  itens: { id: string; descricao: string; quantidade: number }[];
}

export interface ItemMenorPreco {
  itemId: string; descricao: string; quantidade: number;
  fornecedorId: string; fornecedorNome: string; precoUnitario: number; total: number;
}
export interface FornecedorMenorPreco { fornecedorId: string; fornecedorNome: string; total: number; qtdItens: number }

export interface PreviaMenorPreco<C extends CotacaoBase = CotacaoBase> {
  cotacao: C;
  reqNumero: number;
  centroCusto: string;
  centroCustoNome: string;
  itens: ItemMenorPreco[];
  porFornecedor: FornecedorMenorPreco[];
  totalCotacao: number;
  /** Itens que nenhum fornecedor ofertou: ficam fora da aprovação e da Ordem de Compra. */
  semOferta: number;
  /** Só é possível aprovar quando ao menos um item tem preço ofertado. */
  possivel: boolean;
  motivo?: string;
}

export function previaMenorPreco<C extends CotacaoBase>(cotacao: C, req: RequisicaoBase | undefined): PreviaMenorPreco<C> {
  if (!req) {
    return { cotacao, reqNumero: cotacao.requisicaoNumero, centroCusto: "", centroCustoNome: "", itens: [], porFornecedor: [], totalCotacao: 0, semOferta: 0, possivel: false, motivo: "RCS não encontrada" };
  }
  const itens: ItemMenorPreco[] = req.itens.map(item => {
    let melhor: { fornecedorId: string; fornecedorNome: string; precoUnitario: number } | null = null;
    for (const p of cotacao.propostas) {
      const linha = p.itens.find(i => i.itemId === item.id);
      // Item marcado como "Não tem" ou sem preço não concorre.
      if (!linha || linha.naoTem === true || !(linha.precoUnitario > 0)) continue;
      if (!melhor || linha.precoUnitario < melhor.precoUnitario) {
        melhor = { fornecedorId: p.fornecedorId, fornecedorNome: p.fornecedorNome, precoUnitario: linha.precoUnitario };
      }
    }
    return melhor
      ? { itemId: item.id, descricao: item.descricao, quantidade: item.quantidade, ...melhor, total: melhor.precoUnitario * item.quantidade }
      : { itemId: item.id, descricao: item.descricao, quantidade: item.quantidade, fornecedorId: "", fornecedorNome: "—", precoUnitario: 0, total: 0 };
  });
  const cobertos = itens.some(i => i.fornecedorId);
  const mapa = new Map<string, { fornecedorNome: string; total: number; qtdItens: number }>();
  for (const i of itens) {
    if (!i.fornecedorId) continue;
    const cur = mapa.get(i.fornecedorId) ?? { fornecedorNome: i.fornecedorNome, total: 0, qtdItens: 0 };
    cur.total += i.total; cur.qtdItens += 1;
    mapa.set(i.fornecedorId, cur);
  }
  return {
    cotacao,
    reqNumero: req.numero,
    centroCusto: req.centroCusto,
    centroCustoNome: req.centroCustoNome,
    itens,
    porFornecedor: Array.from(mapa.entries()).map(([fornecedorId, v]) => ({ fornecedorId, ...v })),
    totalCotacao: itens.reduce((s, i) => s + i.total, 0),
    semOferta: itens.filter(i => !i.fornecedorId).length,
    possivel: cobertos,
    ...(cobertos ? {} : { motivo: "Nenhum item tem preço ofertado" }),
  };
}
