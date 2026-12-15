import { supabase } from "@/integrations/supabase/client";
import { enviarAguardandoVez } from "@/lib/whatsappEspera";

interface WhatsAppOptions {
  telefone: string;
  mensagem?: string;
  documentUrl?: string;
  documentFilename?: string;
}

export async function enviarWhatsApp(telefone: string, mensagem: string): Promise<{ success: boolean; error?: string }> {
  return enviarWhatsAppComOpcoes({ telefone, mensagem });
}

export async function enviarWhatsAppComDocumento(options: WhatsAppOptions): Promise<{ success: boolean; error?: string }> {
  return enviarWhatsAppComOpcoes(options);
}

async function enviarWhatsAppComOpcoes(options: WhatsAppOptions): Promise<{ success: boolean; error?: string }> {
  try {
    const r = await enviarAguardandoVez(
      corpo => supabase.functions.invoke('send-whatsapp', { body: corpo }),
      { ...options },
    );
    if (!r.success) console.error('Erro ao enviar WhatsApp:', r.error);
    return r;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return { success: false, error: msg };
  }
}
