// Lado da tela para envios de WhatsApp: quando o servidor responde que a mensagem está
// aguardando a vez na fila, espera o tempo indicado e chama de novo com a continuação,
// em vez de manter uma única requisição aberta até estourar o tempo (erro 524).
export type RespostaEnvio = { success: boolean; error?: string; [k: string]: unknown };

type Invocar = (corpo: Record<string, unknown>) => Promise<{ data: any; error: { message: string } | null }>;

const MAX_ETAPAS = 40;

export async function enviarAguardandoVez(
  invocar: Invocar,
  corpo: Record<string, unknown>,
  dormir: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
): Promise<RespostaEnvio> {
  let continuar: string | undefined;
  for (let i = 0; i < MAX_ETAPAS; i++) {
    const { data, error } = await invocar(continuar ? { ...corpo, continuar } : corpo);
    if (error) return { success: false, error: error.message };
    if (!data?.aguardando) return data;
    if (typeof data.continuar !== "string") break;
    continuar = data.continuar;
    await dormir(Math.max(1000, Number(data.esperaMs) || 0));
  }
  return { success: false, error: "A fila de mensagens do WhatsApp está demorando mais que o normal. Tente novamente em alguns minutos." };
}
