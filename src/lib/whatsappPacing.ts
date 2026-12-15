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

/** Reserva o próximo horário livre da fila e devolve o instante (ms) em que o envio é liberado. */
export async function reservarEnvioWhatsApp(): Promise<number> {
  const { data, error } = await bancoServico().rpc("sgm_reservar_envio_whatsapp", {
    _segundos: intervaloEnvioWhatsAppSegundos(),
  });
  if (error) {
    console.error("Fila de WhatsApp indisponível:", error.message);
    throw new Error("Não foi possível aguardar o intervalo de segurança do WhatsApp.");
  }
  const liberadoEm = Date.parse(data);
  if (!Number.isFinite(liberadoEm)) throw new Error("A fila do WhatsApp retornou um horário inválido.");
  return liberadoEm;
}

/**
 * A reserva no banco é rápida e comum a todos os módulos e instâncias. A espera
 * ocorre aqui, sem pg_sleep. Somente a aprovação de SS Emergencial não chama isto.
 */
export async function aguardarEnvioWhatsApp(): Promise<void> {
  const esperaMs = Math.max(0, (await reservarEnvioWhatsApp()) - Date.now());
  if (esperaMs > 0) await new Promise<void>(resolve => setTimeout(resolve, esperaMs));
}
