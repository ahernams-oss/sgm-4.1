import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const INTERVALO_WHATSAPP_MIN_SEGUNDOS = 12;
export const INTERVALO_WHATSAPP_MAX_SEGUNDOS = 40;

/** Um intervalo inteiro, aleatório e inclusivo entre 12 e 40 segundos. */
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

/**
 * O banco mantém uma fila comum a todos os módulos e instâncias. Não chamar para
 * a única exceção autorizada: aprovação de SS com prioridade Emergencial.
 */
export async function aguardarEnvioWhatsApp(db?: SupabaseClient): Promise<void> {
  const { error } = await (db ?? bancoServico()).rpc("sgm_aguardar_envio_whatsapp", {
    _segundos: intervaloEnvioWhatsAppSegundos(),
  });
  if (error) {
    console.error("Fila de WhatsApp indisponível:", error.message);
    throw new Error("Não foi possível aguardar o intervalo de segurança do WhatsApp.");
  }
}
