/**
 * Período de vencimento aplicado à grade de Contas a Pagar.
 * Sem filtro de data, a grade mostra somente os lançamentos do mês atual;
 * meses anteriores (ou futuros) só aparecem quando o usuário informa uma data.
 */
export interface PeriodoContasPagar {
  inicio: string;
  fim: string;
  /** true quando nenhum filtro de data foi informado e vale o mês atual. */
  mesAtual: boolean;
}

const iso = (ano: number, mes: number, dia: number) =>
  `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

export function periodoContasPagar(dataIni: string, dataFim: string, hoje: Date = new Date()): PeriodoContasPagar {
  if (dataIni || dataFim) return { inicio: dataIni, fim: dataFim, mesAtual: false };
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth() + 1;
  const ultimoDia = new Date(ano, mes, 0).getDate();
  return { inicio: iso(ano, mes, 1), fim: iso(ano, mes, ultimoDia), mesAtual: true };
}

/** Indica se o vencimento (AAAA-MM-DD) está dentro do período; limite vazio não restringe. */
export function venceNoPeriodo(vencimento: string, periodo: PeriodoContasPagar): boolean {
  const dia = (vencimento || "").slice(0, 10);
  if (periodo.inicio && dia < periodo.inicio) return false;
  if (periodo.fim && dia > periodo.fim) return false;
  return true;
}
