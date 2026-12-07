export const INTERVALO_ATUALIZACAO_PAINEL_MS = 500_000;

export type RegistroPainel = {
  id: string; origem: "SS" | "OS"; numero: number; situacao: string;
  descricao: string; local: string; pavimento: string; setor: string;
  prioridade: string; data: string;
};
export const ETAPAS_SS = ["Aguardando aprovação", "Orçamento Solicitado", "Orçamento Disponível", "Aprovada", "Em execução", "Concluída", "Cancelada"];
export const ETAPAS_OS = ["Aberta", "Em execução", "Executada", "Serviço Confirmado", "Validada", "Faturada", "Serviço Não Aprovado pela Fiscalização", "Serviço Re-executado", "OS com Orçamento", "Cancelada"];
export const normalizarPainel = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function etapaPainel(r: RegistroPainel): string {
  // Alias de caixa, sem inferir execução a partir de datas ou da SS vinculada.
  if (normalizarPainel(r.situacao) === "em execucao") return "Em execução";
  return r.situacao || "Sem situação";
}
export function resumirPainel(registros: RegistroPainel[], origem: "SS" | "OS") {
  const lista = registros.filter(r => r.origem === origem);
  const etapas = [...new Set([...(origem === "SS" ? ETAPAS_SS : ETAPAS_OS), ...lista.map(etapaPainel)])];
  return etapas.map(etapa => ({ etapa, total: lista.filter(r => etapaPainel(r) === etapa).length }));
}
export function agruparCartoesPainel(registros: RegistroPainel[], origem: "SS" | "OS") {
  return resumirPainel(registros, origem).filter(e => e.total > 0)
    .map(e => ({ etapa: e.etapa, registros: registros.filter(r => r.origem === origem && etapaPainel(r) === e.etapa) }));
}
export function filtrarPainel(registros: RegistroPainel[], tipo: string, etapa: string, busca: string) {
  const termo = normalizarPainel(busca);
  return registros.filter(r => (tipo === "Todos" || r.origem === tipo)
    && (etapa === "Todas" || etapaPainel(r) === etapa)
    && normalizarPainel([r.origem, r.numero, r.descricao, r.local, r.pavimento, r.setor, r.prioridade].join(" ")).includes(termo))
    .sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero || a.id.localeCompare(b.id));
}