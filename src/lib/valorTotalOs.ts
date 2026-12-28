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
  const itens = somar(os.materiais) + somar(os.materiaisEstoque);
  const bdi = percentual(os.bdi);
  const valorBdi = itens * (bdi / 100);
  const eventuais = somar(os.servicosEventuais);
  const bdiEventuais = bdiEventuaisPct ?? bdi;
  const valorBdiEventuais = eventuais * (bdiEventuais / 100);
  return { itens, bdi, valorBdi, eventuais, bdiEventuais, valorBdiEventuais, total: itens + valorBdi + eventuais + valorBdiEventuais };
}

/** O.S. cancelada continua na grade, mas não entra no valor total da barra de filtros. */
export const entraNoValorTotal = (os: { situacao?: string | null }) => os.situacao !== "Cancelada";

/** Soma do valor total das O.S. filtradas, sem as canceladas. */
export function somaValorTotalFiltrado<T extends { situacao?: string | null }>(ordens: T[], valor: (os: T) => number): number {
  return ordens.filter(entraNoValorTotal).reduce((acc, os) => acc + valor(os), 0);
}
