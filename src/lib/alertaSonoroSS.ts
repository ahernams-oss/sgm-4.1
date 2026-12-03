/** O som repete de 3 em 3 minutos enquanto houver urgência em aberto. */
export const INTERVALO_ALERTA_SONORO = 180000;

export interface SolicitacaoAlertaSonoro {
  id: string;
  prioridade: string;
  situacao: string;
  clienteId: string;
}

export function urgenteAtiva(s: SolicitacaoAlertaSonoro): boolean {
  return s.prioridade === "Urgente" && !["Concluída", "Cancelada"].includes(s.situacao);
}

/** Only new urgent entries or transitions into urgency, never the initial backlog. */
export function novasUrgentes<T extends SolicitacaoAlertaSonoro>(
  anterior: ReadonlyMap<string, boolean> | null,
  atuais: readonly T[],
  clienteId: string,
): T[] {
  if (!anterior) return [];
  return atuais.filter(s => urgenteAtiva(s) && anterior.get(s.id) !== true &&
    (clienteId === "all" || s.clienteId === clienteId));
}

/** Urgent requests still waiting for action, in the watched client scope. */
export function urgentesEmAberto<T extends SolicitacaoAlertaSonoro>(
  atuais: readonly T[],
  clienteId: string,
): T[] {
  return atuais.filter(s => urgenteAtiva(s) && (clienteId === "all" || s.clienteId === clienteId));
}

export function snapshotUrgentes(atuais: readonly SolicitacaoAlertaSonoro[]): Map<string, boolean> {
  return new Map(atuais.map(s => [s.id, urgenteAtiva(s)]));
}