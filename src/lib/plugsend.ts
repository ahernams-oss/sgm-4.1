import { supabase } from "@/integrations/supabase/client";
import { enviarAguardandoVez } from "@/lib/whatsappEspera";

interface PlugSendOptions {
  telefone: string;
  mensagem?: string;
  documentUrl?: string;
  documentFilename?: string;
}

export async function enviarPlugSend(
  telefone: string,
  mensagem: string
): Promise<{ success: boolean; error?: string }> {
  return enviarPlugSendComOpcoes({ telefone, mensagem });
}

export async function enviarPlugSendComDocumento(
  options: PlugSendOptions
): Promise<{ success: boolean; error?: string }> {
  return enviarPlugSendComOpcoes(options);
}

async function enviarPlugSendComOpcoes(
  options: PlugSendOptions
): Promise<{ success: boolean; error?: string }> {
  try {
    const r = await enviarAguardandoVez(
      corpo => supabase.functions.invoke("send-plugsend", { body: corpo }),
      { ...options },
    );
    if (!r.success) console.error("Erro PlugSend:", r.error);
    return r;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erro desconhecido";
    return { success: false, error: msg };
  }
}
