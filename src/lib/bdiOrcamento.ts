import { primeiroBdiInformado } from "@/lib/bdisContrato";
import { ehEventualOrcamento } from "@/lib/eventuaisOrcamento";
import { orcamentoSegueCalculoOs } from "@/lib/layoutModeloOs";
import { siglaBdi, SIGNIFICADO_DESCONTO } from "@/lib/siglaBdi";
import { bdiEventuaisDoContrato, parcelasImpressasBdi, totalGruposComBdiGeral, totalItensComBdi } from "@/lib/valorTotalOs";
import type { ItemScoOrcamento } from "@/contexts/OrcamentosContext";

/** Parcela com percentual próprio (desconto da licitação ou BDI de um grupo de itens). */
export interface ParcelaResumoOrcamento { percentual: number; itens: number; valor: number; total: number }

export interface ResumoBdiOrcamento {
  /** Nome do BDI aplicado por último: "BDI Material" ou, nos modelos que seguem a O.S., "BDI Geral". */
  rotuloBdi: string;
  /** Só nos modelos que seguem a O.S.: BDI/desconto do contrato sobre os itens de tabela e materiais, antes do BDI Geral. */
  desconto?: ParcelaResumoOrcamento;
  /** Só nos modelos que seguem a O.S. e com serviços eventuais: BDI Serviços do contrato sobre eles. */
  eventuais?: ParcelaResumoOrcamento;
  percentual: number;
  /** Soma dos itens sobre os quais o BDI incide (serviços eventuais ficam fora, pois já trazem o CITL). */
  base: number;
  valorBdi: number;
  /** Total dos itens (inclusive eventuais) acrescido do BDI. */
  totalComBdi: number;
}

const centavos = (valor: number) => Math.round((Number(valor) || 0) * 100);

/** BDI Material do contrato do cliente (o primeiro contrato, como na O.S.); indefinido quando não informado. */
export function bdiMaterialDoContrato(contratos: unknown): number | undefined {
  const contrato = Array.isArray(contratos) ? contratos[0] : undefined;
  return primeiroBdiInformado([(contrato as { bdiMaterial?: unknown } | undefined)?.bdiMaterial]);
}

export function resumoBdiOrcamento(
  itensSco: ItemScoOrcamento[],
  itensMateriais: { valorTotal: number }[],
  contratos: unknown,
  nomeModelo?: string | null,
): ResumoBdiOrcamento | undefined {
  if (orcamentoSegueCalculoOs(nomeModelo)) return resumoComoOs(itensSco, itensMateriais, contratos);
  const percentual = bdiMaterialDoContrato(contratos);
  if (percentual === undefined) return undefined;
  let base = 0;
  let fora = 0;
  for (const item of itensSco || []) {
    if (ehEventualOrcamento(item)) fora += centavos(item.valorTotal);
    else base += centavos(item.valorTotal);
  }
  for (const item of itensMateriais || []) base += centavos(item.valorTotal);
  const bdi = Math.round((base * percentual) / 100);
  return { rotuloBdi: "BDI Material", percentual, base: base / 100, valorBdi: bdi / 100, totalComBdi: (base + fora + bdi) / 100 };
}

/**
 * Mesma conta da O.S. do modelo: itens de tabela e materiais com o BDI/desconto do contrato, serviços eventuais com o
 * BDI Serviços e, sobre a soma, o BDI Geral; cada parcela é arredondada em centavos antes de entrar no total.
 */
function resumoComoOs(itensSco: ItemScoOrcamento[], itensMateriais: { valorTotal: number }[], contratos: unknown): ResumoBdiOrcamento {
  const lista = (Array.isArray(contratos) ? contratos : []) as { bdi?: unknown; bdiServicos?: unknown; bdiGeral?: unknown }[];
  const bdi = primeiroBdiInformado(lista.map(c => c?.bdi)) ?? 0;
  const itens = itensSco || [];
  const tabela = totalItensComBdi({ materiais: itens.filter(i => !ehEventualOrcamento(i)), materiaisEstoque: itensMateriais }, bdi);
  const bdiEventuais = bdiEventuaisDoContrato(lista, bdi);
  const somaEventuais = itens.filter(ehEventualOrcamento).reduce((s, i) => s + (Number(i.valorTotal) || 0), 0);
  const ev = parcelasImpressasBdi(somaEventuais, bdiEventuais);
  const barra = totalGruposComBdiGeral([tabela.total, ev.total], lista);
  return {
    rotuloBdi: "BDI Geral", percentual: barra.bdiGeral, base: barra.subtotal, valorBdi: barra.valorBdi, totalComBdi: barra.total,
    desconto: { percentual: bdi, itens: tabela.itens, valor: tabela.valorBdi, total: tabela.total },
    ...(ev.subtotal ? { eventuais: { percentual: bdiEventuais, itens: ev.subtotal, valor: ev.valorBdi, total: ev.total } } : {}),
  };
}

export const formatarPercentualBdi = (percentual: number) =>
  `${percentual.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;

type OrcamentoComItens = { valorTotal: number; itensSco: ItemScoOrcamento[]; itensMateriais: { valorTotal: number }[] };

/** Valor do orçamento exibido nas listas: total com o BDI Material do contrato, ou o total salvo quando não há BDI. */
export function valorOrcamentoComBdi(orc: OrcamentoComItens | null | undefined, contratos: unknown, nomeModelo?: string | null): number {
  if (!orc) return 0;
  const total = Number(orc.valorTotal) || 0;
  return resumoBdiOrcamento(orc.itensSco, orc.itensMateriais, contratos, nomeModelo)?.totalComBdi ?? total;
}

/** Valor comparado com o limite de aprovação: nunca abaixo do total salvo, como na conferência do banco. */
export function valorLimiteOrcamento(orc: OrcamentoComItens | null | undefined, contratos: unknown, nomeModelo?: string | null): number {
  if (!orc) return 0;
  return Math.max(Number(orc.valorTotal) || 0, valorOrcamentoComBdi(orc, contratos, nomeModelo));
}

export interface LinhaResumoOrcamento { rotulo: string; valor: number; destaque: boolean }

const rotuloParcela = (p: ParcelaResumoOrcamento, complemento = "") => {
  const sigla = siglaBdi(p.percentual);
  const nome = sigla === "BDI" ? sigla : `${sigla} ${SIGNIFICADO_DESCONTO}`;
  return `${nome}${complemento} (${formatarPercentualBdi(p.percentual)}):`;
};

/** Linhas impressas depois do total dos itens no PDF e no Excel do orçamento, na ordem em que a conta é feita. */
export function linhasResumoOrcamento(r: ResumoBdiOrcamento): LinhaResumoOrcamento[] {
  const linhas: LinhaResumoOrcamento[] = [];
  if (r.desconto) {
    linhas.push({ rotulo: rotuloParcela(r.desconto), valor: r.desconto.valor, destaque: false });
    if (r.eventuais) linhas.push({ rotulo: rotuloParcela(r.eventuais, " - Serviços Eventuais"), valor: r.eventuais.valor, destaque: false });
    linhas.push({ rotulo: `TOTAL COM ${siglaBdi(r.desconto.percentual) === "BDI" ? "BDI" : "DESCONTO"}:`, valor: r.base, destaque: true });
  }
  linhas.push({ rotulo: `${r.rotuloBdi} (${formatarPercentualBdi(r.percentual)}):`, valor: r.valorBdi, destaque: false });
  linhas.push({ rotulo: r.desconto ? "VALOR TOTAL DO ORÇAMENTO:" : "TOTAL COM BDI:", valor: r.totalComBdi, destaque: true });
  return linhas;
}
