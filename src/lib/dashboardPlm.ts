import type { PlanoAtividade, PlanoExecucao, PlanoManutencao } from "@/contexts/PlanosManutencaoContext";
import { atividadePlmAtrasada } from "./plmSmart";

export function situacaoAtividadePlm(a: PlanoAtividade, hoje: string): string {
  if (atividadePlmAtrasada(a, hoje)) return "Atrasada";
  return a.status || "Pendente";
}

export function resumirDashboardPlm(planos: PlanoManutencao[], atividades: PlanoAtividade[], execucoes: PlanoExecucao[], hoje: string, inicio = "", fim = "") {
  const ids = new Set(planos.map(p => p.id));
  const atividadesVisiveis = atividades.filter(a => ids.has(a.plano_id));
  const execucoesVisiveis = execucoes.filter(e => ids.has(e.plano_id) && e.data_execucao &&
    (!inicio || e.data_execucao.slice(0, 10) >= inicio) && (!fim || e.data_execucao.slice(0, 10) <= fim));
  const limite = new Date(`${hoje}T12:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + 7);
  const daquiSete = limite.toISOString().slice(0, 10);
  const atrasadas = atividadesVisiveis.filter(a => atividadePlmAtrasada(a, hoje));
  const proximas = atividadesVisiveis.filter(a => a.status !== "Concluída" && !atividadePlmAtrasada(a, hoje) &&
    a.proxima_execucao && a.proxima_execucao.slice(0, 10) >= hoje && a.proxima_execucao.slice(0, 10) <= daquiSete);
  const valores = execucoesVisiveis.map(e => e.percentual_conformidade).filter(v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100);
  const conformidade = valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : null;
  const situacoes = new Map<string, number>();
  atividadesVisiveis.forEach(a => { const s = situacaoAtividadePlm(a, hoje); situacoes.set(s, (situacoes.get(s) || 0) + 1); });
  const meses = new Map<string, number>();
  const primeiroMes = (inicio || [...execucoesVisiveis].map(e => e.data_execucao.slice(0, 10)).sort()[0] || hoje).slice(0, 7);
  const ultimoMes = (fim || hoje).slice(0, 7);
  const cursor = new Date(`${primeiroMes}-01T12:00:00Z`);
  while (cursor.toISOString().slice(0, 7) <= ultimoMes && meses.size < 1200) {
    meses.set(cursor.toISOString().slice(0, 7), 0);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  execucoesVisiveis.forEach(e => { const mes = e.data_execucao.slice(0, 7); meses.set(mes, (meses.get(mes) || 0) + 1); });
  return {
    atividades: atividadesVisiveis, execucoes: execucoesVisiveis, atrasadas, proximas, conformidade,
    ativos: planos.filter(p => p.status === "Ativo").length,
    situacoes: [...situacoes].map(([nome, quantidade]) => ({ nome, quantidade })),
    meses: [...meses].sort(([a], [b]) => a.localeCompare(b)).map(([mes, quantidade]) => ({ mes: `${mes.slice(5, 7)}/${mes.slice(0, 4)}`, quantidade })),
    porPlano: planos.map(plano => {
      const ats = atividadesVisiveis.filter(a => a.plano_id === plano.id);
      const exs = execucoesVisiveis.filter(e => e.plano_id === plano.id);
      return { plano, atividades: ats.length, atrasadas: atrasadas.filter(a => a.plano_id === plano.id).length,
        proximas: proximas.filter(a => a.plano_id === plano.id).length, execucoes: exs.length,
        ultima: exs.map(e => e.data_execucao).sort().at(-1) || "" };
    }).sort((a, b) => b.atrasadas - a.atrasadas || a.plano.titulo.localeCompare(b.plano.titulo, "pt-BR")),
  };
}