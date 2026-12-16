import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const INTERVALO_WHATSAPP_MIN_SEGUNDOS = 12;
export const INTERVALO_WHATSAPP_MAX_SEGUNDOS = 180;

/** Um intervalo inteiro, aleatório e inclusivo entre 12 e 180 segundos. */
export function intervaloEnvioWhatsAppSegundos(aleatorio: () => number = Math.random): number {
  const fator = Math.min(1, Math.max(0, aleatorio()));
  return Math.min(
    INTERVALO_WHATSAPP_MAX_SEGUNDOS,
    Math.floor(INTERVALO_WHATSAPP_MIN_SEGUNDOS + fator * (INTERVALO_WHATSAPP_MAX_SEGUNDOS - INTERVALO_WHATSAPP_MIN_SEGUNDOS + 1)),
  );
}

let clienteServico: SupabaseClient | undefined;

function bancoServico(): SupabaseClient {
  if (!clienteServico) {
    const url = process.env["SUPABASE_URL"];
    const chave = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !chave) throw new Error("Serviço de fila do WhatsApp não configurado.");
    clienteServico = createClient(url, chave, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return clienteServico;
}

const dormir = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Tenta tomar a vez de envio agora. `null` = liberado (o banco já bloqueou o próximo envio
 * por 12 a 180 s); senão, o instante (ms) em que a fila volta a liberar.
 * A vez só é tomada na hora de enviar, então quem desiste não ocupa lugar na fila.
 */
export async function tomarVezWhatsApp(): Promise<number | null> {
  const { data, error } = await bancoServico().rpc("sgm_tomar_vez_whatsapp", {
    _segundos: intervaloEnvioWhatsAppSegundos(),
  });
  if (error) {
    console.error("Fila de WhatsApp indisponível:", error.message);
    throw new Error("Não foi possível aguardar o intervalo de segurança do WhatsApp.");
  }
  if (data === null || data === undefined) return null;
  const livreEm = Date.parse(data);
  if (!Number.isFinite(livreEm)) throw new Error("A fila do WhatsApp retornou um horário inválido.");
  return livreEm;
}

/**
 * Aguarda a vez por no máximo `limiteMs`. Devolve 0 quando a vez foi tomada (pode enviar);
 * senão, quanto ainda falta (ms) para a fila liberar, sem ter tomado a vez.
 */
export async function esperarVezWhatsApp(limiteMs = Number.POSITIVE_INFINITY): Promise<number> {
  const fim = Date.now() + limiteMs;
  for (;;) {
    const livreEm = await tomarVezWhatsApp();
    if (livreEm === null) return 0;
    const falta = Math.max(1, livreEm - Date.now());
    if (Date.now() + falta > fim) return falta;
    // Pequena folga aleatória para envios simultâneos não disputarem no mesmo instante.
    await dormir(falta + Math.floor(Math.random() * 400));
  }
}

/**
 * Espera inteira dentro da chamada (rotinas do próprio servidor), sem pg_sleep.
 * Somente a aprovação de SS Emergencial não chama isto.
 */
export async function aguardarEnvioWhatsApp(): Promise<void> {
  await esperarVezWhatsApp();
}
