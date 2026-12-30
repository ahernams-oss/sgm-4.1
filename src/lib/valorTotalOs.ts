import { primeiroBdiInformado } from "@/lib/bdisContrato";

type ItemValor = { valorTotal?: unknown };

const somar = (itens?: ItemValor[] | null) =>
  (itens || []).reduce((s, m) => s + (Number(m?.valorTotal) || 0), 0);

const percentual = (valor: unknown) => primeiroBdiInformado([valor]) ?? 0;

/** BDI aplicado aos serviços eventuais: "BDI Serviços" do contrato; sem ele, o BDI geral da O.S. (mesma regra do PDF da O.S.). */
export function bdiEventuaisDoContrato(contratos: { bdiServicos?: unknown }[] | undefined | null, bdiGeral: unknown): number {
  return primeiroBdiInformado((contratos || []).map(c => c?.bdiServicos)) ?? percentual(bdiGeral);
}

export interface ResumoValoresOs {
  itens: number;
  bdi: number;
  valorBdi: number;
  eventuais: number;
  bdiEventuais: number;
  valorBdiEventuais: number;
  total: number;
}

/** Valores da O.S.: itens de tabela e estoque com o BDI da O.S., mais serviços eventuais com o BDI de serviços. */
export function resumoValoresOs(os: {
  materiais?: ItemValor[] | null;
  materiaisEstoque?: ItemValor[] | null;
  servicosEventuais?: ItemValor[] | null;
  bdi?: unknown;
}, bdiEventuaisPct?: number): ResumoValoresOs {
  const bdi = percentual(os.bdi);
  const tabela = totalItensComBdi(os, bdi);
  const bdiEventuais = bdiEventuaisPct ?? bdi;
  const ev = parcelasImpressasBdi(somar(os.servicosEventuais), bdiEventuais);
  return {
    itens: tabela.itens, bdi, valorBdi: tabela.valorBdi,
    eventuais: ev.subtotal, bdiEventuais, valorBdiEventuais: ev.valorBdi,
    total: somaImpressa(tabela.total, ev.total),
  };
}

/** O.S. cancelada continua na grade, mas não entra no valor total da barra de filtros. */
export const entraNoValorTotal = (os: { situacao?: string | null }) => os.situacao !== "Cancelada";

/** Soma do valor total das O.S. filtradas, sem as canceladas. */
export function somaValorTotalFiltrado<T extends { situacao?: string | null }>(ordens: T[], valor: (os: T) => number): number {
  return ordens.filter(entraNoValorTotal).reduce((acc, os) => acc + valor(os), 0);
}

/** Arredonda em centavos como a formatação em reais da tela (meio centavo sobe, pelo valor decimal e não pelo binário). */
const centavos = (n: number) => {
  const v = Number(n) || 0;
  return (Math.sign(v) * Math.round(Number((Math.abs(v) * 100).toPrecision(12)))) / 100 || 0;
};

/**
 * Arredonda o valor do BDI/desconto em centavos pela regra da ABNT NBR 5891: acima de meio centavo sobe, abaixo desce
 * e, quando sobra exatamente meio centavo, fica o centavo par (3.531,465 vira 3.531,46; 770,775 vira 770,78).
 */
export const centavosDesconto = (n: number) => {
  const v = Number(n) || 0;
  const x = Number((Math.abs(v) * 100).toPrecision(12));
  const inteiro = Math.floor(x);
  const meio = Math.abs(x - inteiro - 0.5) < 1e-6;
  const arredondado = meio ? (inteiro % 2 === 0 ? inteiro : inteiro + 1) : Math.round(x);
  return (Math.sign(v) * arredondado) / 100 || 0;
};

/**
 * Parcelas impressas de um quadro de valores: primeiro arredonda o valor do BDI (ou desconto) em centavos e só então
 * soma ao subtotal, de modo que o total é sempre o subtotal mais o BDI/desconto já arredondado.
 */
export function parcelasImpressasBdi(subtotal: number, bdiPct: number) {
  const base = centavos(subtotal);
  const valorBdi = centavosDesconto(base * (bdiPct / 100));
  return { subtotal: base, valorBdi, total: centavos(base + valorBdi) };
}

/** Total final impresso: soma dos totais dos quadros, já em centavos. */
export const somaImpressa = (...totais: number[]) => centavos(totais.reduce((s, t) => s + t, 0));

/**
 * Itens de tabela e de estoque com o BDI/desconto, como nos quadros impressos da O.S.: em cada quadro o BDI é
 * arredondado em centavos antes de entrar no total. Telas, faturamento e relatórios usam este cálculo para
 * mostrar o mesmo valor da ordem impressa.
 */
export function totalItensComBdi(
  os: { materiais?: ItemValor[] | null; materiaisEstoque?: ItemValor[] | null },
  bdiPct: number,
) {
  const tabela = parcelasImpressasBdi(somar(os.materiais), bdiPct);
  const estoque = parcelasImpressasBdi(somar(os.materiaisEstoque), bdiPct);
  return {
    itens: somaImpressa(tabela.subtotal, estoque.subtotal),
    valorBdi: somaImpressa(tabela.valorBdi, estoque.valorBdi),
    total: somaImpressa(tabela.total, estoque.total),
  };
}

/**
 * Barra final da O.S.: soma dos totais já impressos dos grupos (tabela, estoque e eventuais) acrescida do "BDI Geral"
 * do contrato, com o valor do BDI arredondado antes de somar; sem BDI Geral informado, o percentual é zero.
 */
export function totalGruposComBdiGeral(totaisGrupos: number[], contratos: { bdiGeral?: unknown }[] | undefined | null) {
  const bdiGeral = primeiroBdiInformado((contratos || []).map(c => c?.bdiGeral)) ?? 0;
  return { bdiGeral, ...parcelasImpressasBdi(somaImpressa(...totaisGrupos), bdiGeral) };
}
