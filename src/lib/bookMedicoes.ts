// Book de relatórios da Medição de Serviços de Obras.
// Cada relatório é uma tabela montada só com as medições já filtradas na tela;
// o mesmo resultado alimenta o PDF e o Excel (gerarBookGestaoPessoas).
import { contaComoMedido } from "./aprovacaoMedicao";
import { exibirData } from "@/lib/exibirData";
import type { Celula, TabelaBook } from "@/lib/bookGestaoPessoas";

export interface ItemMedBook { id: string; descricao: string; unidade: string; quantidade_contratada: number; valor_unitario: number; valor_total_contratado: number }
export interface LancMedBook {
  numero: number; data: string; tipo: string; valor_total: number; percentual_total: number; status: string; observacao: string;
  itens: { item_id: string; valor?: number; percentual?: number }[];
}
export interface MedBook {
  numero: number; cliente_nome: string; contrato: string; descricao: string; status: string;
  valor_total_contratado: number; valor_total_medido: number;
  itens: ItemMedBook[]; medicoes: LancMedBook[];
  fornecedor_nome?: string | null; data_pagamento?: string | null; ordem_compra_numero?: number | null;
  valor_lasant?: number | null; valor_empreiteiro?: number | null;
}

export type TipoBookMedicao =
  | "med_analitico" | "med_status" | "med_cliente" | "med_fornecedor" | "med_contrato" | "med_saldo"
  | "itens_analitico" | "itens_saldo"
  | "lanc_analitico" | "lanc_mes" | "lanc_fornecedor"
  | "pag_previsao" | "pag_divisao";

export interface RelatorioBookMedicao { value: TipoBookMedicao; label: string; desc: string }

export const GRUPOS_BOOK_MEDICAO: { value: string; label: string; relatorios: RelatorioBookMedicao[] }[] = [
  {
    value: "medicoes", label: "Medições", relatorios: [
      { value: "med_analitico", label: "Medições — Analítico", desc: "Lista completa com cliente, fornecedor, contratado, medido e saldo." },
      { value: "med_status", label: "Medições por Status", desc: "Quantidade e valores em cada status." },
      { value: "med_cliente", label: "Medições por Cliente / Obra", desc: "Contratado, medido e saldo por cliente." },
      { value: "med_fornecedor", label: "Medições por Fornecedor", desc: "Contratado, medido e saldo por fornecedor." },
      { value: "med_contrato", label: "Medições por Contrato", desc: "Contratado, medido e saldo por contrato." },
      { value: "med_saldo", label: "Saldo a Medir", desc: "Medições ainda com saldo, do maior para o menor." },
    ],
  },
  {
    value: "itens", label: "Itens de Serviço", relatorios: [
      { value: "itens_analitico", label: "Itens Contratados — Analítico", desc: "Todos os itens, com quantidade, valor, medido e saldo." },
      { value: "itens_saldo", label: "Itens com Saldo a Medir", desc: "Somente os itens que ainda não foram medidos por inteiro." },
    ],
  },
  {
    value: "lancamentos", label: "Lançamentos", relatorios: [
      { value: "lanc_analitico", label: "Lançamentos — Analítico", desc: "Cada lançamento de medição, com data, tipo e valor." },
      { value: "lanc_mes", label: "Lançamentos por Mês", desc: "Quantidade e valor medido em cada mês." },
      { value: "lanc_fornecedor", label: "Lançamentos por Fornecedor", desc: "Quantidade e valor medido por fornecedor." },
    ],
  },
  {
    value: "pagamentos", label: "Pagamentos", relatorios: [
      { value: "pag_previsao", label: "Previsão de Pagamento", desc: "Medições com data de pagamento, em ordem de data." },
      { value: "pag_divisao", label: "Divisão Lasant / Empreiteiro", desc: "Valores da Lasant e do empreiteiro por medição." },
    ],
  },
];

export const RELATORIOS_BOOK_MEDICAO: RelatorioBookMedicao[] = GRUPOS_BOOK_MEDICAO.flatMap((g) => g.relatorios);

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (parte: number, total: number) => `${(total > 0 ? (parte / total) * 100 : 0).toFixed(2).replace(".", ",")}%`;
const ou = (v: string | null | undefined, padrao: string) => (v ?? "").trim() || padrao;
const ordem = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true });
const saldo = (m: MedBook) => r2(n(m.valor_total_contratado) - n(m.valor_total_medido));
const fornecedor = (m: MedBook) => ou(m.fornecedor_nome, "Sem fornecedor");
const oc = (m: MedBook) => (m.ordem_compra_numero ? String(m.ordem_compra_numero) : "");

/** Valor já medido de um item: soma do item em todos os lançamentos da medição. */
export function medidoDoItem(m: MedBook, item: ItemMedBook): number {
  return r2((m.medicoes ?? []).filter(contaComoMedido).reduce((s, l) => s + (l.itens ?? []).filter((i) => i.item_id === item.id)
    .reduce((t, i) => t + (i.valor != null ? n(i.valor) : (n(i.percentual) / 100) * n(item.valor_total_contratado)), 0), 0));
}

/** Agrupa as medições e devolve uma linha por grupo com quantidade, contratado, medido, saldo e % medido. */
function porGrupo(meds: MedBook[], titulo: string, chave: (m: MedBook) => string): TabelaBook {
  const mapa = new Map<string, MedBook[]>();
  for (const m of meds) { const k = chave(m); mapa.set(k, [...(mapa.get(k) ?? []), m]); }
  const linha = (nome: string, lista: MedBook[]): Celula[] => {
    const c = r2(lista.reduce((s, m) => s + n(m.valor_total_contratado), 0));
    const md = r2(lista.reduce((s, m) => s + n(m.valor_total_medido), 0));
    return [nome, lista.length, c, md, r2(c - md), pct(md, c)];
  };
  const body = Array.from(mapa.entries()).sort((a, b) => ordem(a[0], b[0])).map(([k, l]) => linha(k, l));
  if (meds.length) body.push(linha("TOTAL", meds));
  return { head: [titulo, "Medições", "Valor Contratado", "Valor Medido", "Saldo", "% Medido"], body, moeda: [2, 3, 4] };
}

function analitico(meds: MedBook[]): TabelaBook {
  const body: Celula[][] = meds.map((m) => [
    m.numero, oc(m), m.cliente_nome, fornecedor(m), m.contrato, m.descricao,
    r2(n(m.valor_total_contratado)), r2(n(m.valor_total_medido)), saldo(m), pct(n(m.valor_total_medido), n(m.valor_total_contratado)), m.status,
  ]);
  if (meds.length) {
    const c = r2(meds.reduce((s, m) => s + n(m.valor_total_contratado), 0));
    const md = r2(meds.reduce((s, m) => s + n(m.valor_total_medido), 0));
    body.push(["TOTAL", "", "", "", "", `${meds.length} medição(ões)`, c, md, r2(c - md), pct(md, c), ""]);
  }
  return { head: ["Nº", "OC", "Cliente / Obra", "Fornecedor", "Contrato", "Descrição", "Valor Contratado", "Valor Medido", "Saldo", "% Medido", "Status"], body, moeda: [6, 7, 8] };
}

function itens(meds: MedBook[], soComSaldo: boolean): TabelaBook {
  const body: Celula[][] = [];
  let c = 0, md = 0;
  for (const m of meds) for (const i of m.itens ?? []) {
    const medido = medidoDoItem(m, i);
    const total = r2(n(i.valor_total_contratado));
    if (soComSaldo && r2(total - medido) <= 0) continue;
    c += total; md += medido;
    body.push([m.numero, m.cliente_nome, i.descricao, i.unidade, n(i.quantidade_contratada), r2(n(i.valor_unitario)), total, medido, r2(total - medido), pct(medido, total)]);
  }
  if (body.length) body.push(["TOTAL", "", `${body.length} item(ns)`, "", "", "", r2(c), r2(md), r2(c - md), pct(md, c)]);
  return { head: ["Medição", "Cliente / Obra", "Item", "Un.", "Qtd.", "Valor Unitário", "Valor Contratado", "Valor Medido", "Saldo", "% Medido"], body, moeda: [5, 6, 7, 8] };
}

const lancamentos = (meds: MedBook[]) => meds.flatMap((m) => (m.medicoes ?? []).map((l) => ({ m, l })));

function lancAnalitico(meds: MedBook[]): TabelaBook {
  const lista = lancamentos(meds).sort((a, b) => ou(a.l.data, "").localeCompare(ou(b.l.data, "")) || a.m.numero - b.m.numero || a.l.numero - b.l.numero);
  const body: Celula[][] = lista.map(({ m, l }) => [
    exibirData(l.data, ""), m.numero, l.numero, m.cliente_nome, fornecedor(m), l.tipo === "valor" ? "Valor" : "Percentual",
    r2(n(l.valor_total)), `${n(l.percentual_total).toFixed(2).replace(".", ",")}%`, ou(l.status, ""), ou(l.observacao, ""),
  ]);
  // O total soma só o que foi liberado; pendentes e reprovados aparecem na lista com o próprio status.
  if (lista.length) body.push(["TOTAL LIBERADO", "", "", `${lista.length} lançamento(s)`, "", "", r2(lista.filter((x) => contaComoMedido(x.l)).reduce((s, x) => s + n(x.l.valor_total), 0)), "", "", ""]);
  return { head: ["Data", "Medição", "Lançamento", "Cliente / Obra", "Fornecedor", "Tipo", "Valor", "% do Contrato", "Status", "Observação"], body, moeda: [6] };
}

function lancPor(meds: MedBook[], titulo: string, chave: (x: { m: MedBook; l: LancMedBook }) => string, rotulo: (k: string) => string): TabelaBook {
  const lista = lancamentos(meds).filter((x) => contaComoMedido(x.l));
  const mapa = new Map<string, { qtd: number; valor: number }>();
  for (const x of lista) { const k = chave(x); const a = mapa.get(k) ?? { qtd: 0, valor: 0 }; mapa.set(k, { qtd: a.qtd + 1, valor: a.valor + n(x.l.valor_total) }); }
  const total = r2(lista.reduce((s, x) => s + n(x.l.valor_total), 0));
  const body: Celula[][] = Array.from(mapa.entries()).sort((a, b) => ordem(a[0], b[0])).map(([k, v]) => [rotulo(k), v.qtd, r2(v.valor), pct(v.valor, total)]);
  if (lista.length) body.push(["TOTAL", lista.length, total, pct(total, total)]);
  return { head: [titulo, "Lançamentos", "Valor Medido", "% do Total"], body, moeda: [2] };
}

function pagPrevisao(meds: MedBook[]): TabelaBook {
  const lista = meds.filter((m) => (m.data_pagamento ?? "").trim()).sort((a, b) => ou(a.data_pagamento, "").localeCompare(ou(b.data_pagamento, "")) || a.numero - b.numero);
  const body: Celula[][] = lista.map((m) => [exibirData(m.data_pagamento, ""), m.numero, oc(m), m.cliente_nome, fornecedor(m), m.contrato, r2(n(m.valor_total_medido)), saldo(m), m.status]);
  if (lista.length) body.push(["TOTAL", "", "", `${lista.length} medição(ões)`, "", "", r2(lista.reduce((s, m) => s + n(m.valor_total_medido), 0)), r2(lista.reduce((s, m) => s + saldo(m), 0)), ""]);
  return { head: ["Data de Pagamento", "Medição", "OC", "Cliente / Obra", "Fornecedor", "Contrato", "Valor Medido", "Saldo", "Status"], body, moeda: [6, 7] };
}

function pagDivisao(meds: MedBook[]): TabelaBook {
  const soma = (f: (m: MedBook) => number) => r2(meds.reduce((s, m) => s + f(m), 0));
  const body: Celula[][] = meds.map((m) => [m.numero, m.cliente_nome, fornecedor(m), r2(n(m.valor_total_contratado)), r2(n(m.valor_lasant)), r2(n(m.valor_empreiteiro)), r2(n(m.valor_total_medido)), exibirData(m.data_pagamento, "")]);
  if (meds.length) body.push(["TOTAL", `${meds.length} medição(ões)`, "", soma((m) => n(m.valor_total_contratado)), soma((m) => n(m.valor_lasant)), soma((m) => n(m.valor_empreiteiro)), soma((m) => n(m.valor_total_medido)), ""]);
  return { head: ["Medição", "Cliente / Obra", "Fornecedor", "Valor Contratado", "Valor Lasant", "Valor Empreiteiro", "Valor Medido", "Data de Pagamento"], body, moeda: [3, 4, 5, 6] };
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const rotuloMes = (k: string) => { const m = /^(\d{4})-(\d{2})$/.exec(k); return m ? `${MESES[Number(m[2]) - 1] ?? m[2]}/${m[1]}` : "Sem data"; };

export function montarRelatorioBookMedicao(tipo: TipoBookMedicao, meds: MedBook[]): TabelaBook {
  const ordenadas = [...meds].sort((a, b) => a.numero - b.numero);
  switch (tipo) {
    case "med_analitico": return analitico(ordenadas);
    case "med_status": return porGrupo(ordenadas, "Status", (m) => ou(m.status, "Sem status"));
    case "med_cliente": return porGrupo(ordenadas, "Cliente / Obra", (m) => ou(m.cliente_nome, "Sem cliente"));
    case "med_fornecedor": return porGrupo(ordenadas, "Fornecedor", fornecedor);
    case "med_contrato": return porGrupo(ordenadas, "Contrato", (m) => ou(m.contrato, "Sem contrato"));
    case "med_saldo": return analitico(ordenadas.filter((m) => saldo(m) > 0).sort((a, b) => saldo(b) - saldo(a)));
    case "itens_analitico": return itens(ordenadas, false);
    case "itens_saldo": return itens(ordenadas, true);
    case "lanc_analitico": return lancAnalitico(ordenadas);
    case "lanc_mes": return lancPor(ordenadas, "Mês", ({ l }) => (/^\d{4}-\d{2}/.exec(ou(l.data, "")) ?? [""])[0] ?? "", rotuloMes);
    case "lanc_fornecedor": return lancPor(ordenadas, "Fornecedor", ({ m }) => fornecedor(m), (k) => k);
    case "pag_previsao": return pagPrevisao(ordenadas);
    case "pag_divisao": return pagDivisao(ordenadas);
  }
}
