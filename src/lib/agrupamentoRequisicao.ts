/**
 * Agrupamento de Requisições de Compras feito pela Inteligência de Compras.
 * A marca fica em cada item da RC de origem (id e número da RC agrupada), para que o
 * solicitante veja para onde o item foi mesmo sem acesso à RC agrupada.
 */
export interface ItemAgrupavel {
  id: string;
  agrupadoEm?: string;
  agrupadoNumero?: number;
  agrupadoEmData?: string;
}
export interface DestinoAgrupamento { id: string; numero: number }
export type TipoAgrupamento = "nenhum" | "parcial" | "total";

export const formatarRcs = (numero: number) => `RCS-${String(numero).padStart(4, "0")}`;

export const itemAgrupado = (item: ItemAgrupavel) => !!item.agrupadoEm;

/** Itens que continuam na própria RC e ainda precisam ser cotados por ela. */
export function itensACotar<T extends ItemAgrupavel>(itens: T[]): T[] {
  return itens.filter(i => !itemAgrupado(i));
}

export function situacaoAgrupamento(itens: ItemAgrupavel[]): { tipo: TipoAgrupamento; destinos: DestinoAgrupamento[] } {
  const agrupados = itens.filter(itemAgrupado);
  const destinos = new Map<string, DestinoAgrupamento>();
  for (const i of agrupados) destinos.set(i.agrupadoEm!, { id: i.agrupadoEm!, numero: i.agrupadoNumero ?? 0 });
  const tipo: TipoAgrupamento = agrupados.length === 0 ? "nenhum" : agrupados.length === itens.length ? "total" : "parcial";
  return { tipo, destinos: [...destinos.values()].sort((a, b) => a.numero - b.numero) };
}

/** Texto do selo mostrado ao solicitante; vazio quando a RC não foi agrupada. */
export function rotuloAgrupamento(itens: ItemAgrupavel[]): string {
  const { tipo, destinos } = situacaoAgrupamento(itens);
  if (tipo === "nenhum") return "";
  const rcs = destinos.map(d => formatarRcs(d.numero)).join(", ");
  return `${tipo === "total" ? "Agrupada" : "Parcialmente agrupada"} na ${rcs}`;
}

/** Marca os itens escolhidos como agrupados na RC de destino; os já agrupados não mudam. */
export function marcarItensAgrupados<T extends ItemAgrupavel>(itens: T[], escolhido: (item: T) => boolean, destino: DestinoAgrupamento, dataHora: string): T[] {
  return itens.map(i => (!itemAgrupado(i) && escolhido(i)
    ? { ...i, agrupadoEm: destino.id, agrupadoNumero: destino.numero, agrupadoEmData: dataHora }
    : i));
}

/** Devolve à RC de origem os itens que estavam na RC agrupada (usado quando ela é cancelada). */
export function liberarItensAgrupados<T extends ItemAgrupavel>(itens: T[], destinoId: string): T[] {
  return itens.map(i => {
    if (i.agrupadoEm !== destinoId) return i;
    const { agrupadoEm: _a, agrupadoNumero: _n, agrupadoEmData: _d, ...resto } = i;
    return resto as T;
  });
}

/** RCs cujos itens foram levados para a RC agrupada informada. */
export function origensDaAgrupada<R extends { id: string; itens: ItemAgrupavel[] }>(requisicoes: R[], destinoId: string): R[] {
  return requisicoes.filter(r => r.id !== destinoId && r.itens.some(i => i.agrupadoEm === destinoId));
}

/** Motivo que impede abrir cotação para a RC; vazio quando pode cotar. */
export function motivoBloqueioCotacao(itens: ItemAgrupavel[]): string {
  const { tipo, destinos } = situacaoAgrupamento(itens);
  if (tipo !== "total") return "";
  return `Esta requisição foi agrupada na ${destinos.map(d => formatarRcs(d.numero)).join(", ")}. A cotação deve ser feita pela requisição agrupada.`;
}

/** Opção do filtro de status que reúne as RCs totalmente agrupadas. */
export const FILTRO_STATUS_AGRUPADA = "Agrupada";

/**
 * Filtro de status da grade: a RC totalmente agrupada aparece só em "Agrupada" (é o selo que ela
 * mostra no lugar do status) e deixa de contar no status gravado, como "Enviada".
 */
export function correspondeAoFiltroStatus(req: { status: string; itens: ItemAgrupavel[] }, filtro: string): boolean {
  if (filtro === "Todos") return true;
  const agrupada = situacaoAgrupamento(req.itens).tipo === "total";
  if (filtro === FILTRO_STATUS_AGRUPADA) return agrupada;
  return !agrupada && req.status === filtro;
}
