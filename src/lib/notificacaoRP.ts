import { notificarRequisicaoPessoal } from "./notificacaoRP.functions";
import { toast } from "sonner";

const MAX_CHAMADAS = 80;
/** O servidor ainda aguarda até 20 s; a tela volta um pouco antes do horário liberado. */
const ANTECEDENCIA_MS = 10_000;

type Etapa = { avisos: string[]; proximo?: number | null; esperaMs?: number };

/**
 * Envia os avisos da requisição um destino por chamada. Quando a fila do WhatsApp ainda não
 * liberou, aguarda o tempo indicado e chama de novo, em vez de manter uma requisição aberta
 * pelo intervalo de segurança inteiro (que estourava o tempo e mostrava falha indevida).
 */
export async function percorrerAvisosRP(
  enviarEtapa: (indice: number) => Promise<Etapa>,
  dormir: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
): Promise<string[]> {
  const avisos = new Set<string>();
  let indice: number | null = 0;
  for (let i = 0; i < MAX_CHAMADAS && indice !== null; i++) {
    const r = await enviarEtapa(indice);
    for (const aviso of r.avisos) avisos.add(aviso);
    indice = r.proximo ?? null;
    if (indice !== null && r.esperaMs) await dormir(Math.max(1000, r.esperaMs - ANTECEDENCIA_MS));
  }
  if (indice !== null) avisos.add("A fila de mensagens do WhatsApp está demorando mais que o normal; parte dos avisos não foi enviada.");
  return [...avisos];
}

async function enviarAgora(opts: { mensagem: string; requisicaoId: string }) {
  try {
    const avisos = await percorrerAvisosRP(indice => notificarRequisicaoPessoal({ data: { ...opts, indice } }));
    for (const aviso of avisos) toast.warning(`Registro salvo. ${aviso}`);
  } catch {
    toast.warning("Registro salvo, mas não foi possível enviar os avisos de WhatsApp.");
  }
}

let fila: Promise<void> = Promise.resolve();

/**
 * Coloca os avisos na fila desta aba e retorna na hora: o salvamento não fica preso ao
 * intervalo de segurança do WhatsApp. Os avisos saem em ordem, com a tela aberta.
 */
export function enviarNotificacaoRP(opts: { mensagem: string; requisicaoId: string }): Promise<void> {
  fila = fila.then(() => enviarAgora(opts));
  return Promise.resolve();
}
