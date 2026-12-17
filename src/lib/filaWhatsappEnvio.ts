import { supabase } from "@/integrations/supabase/client";
import { drenarFila, enfileirar, type InvocarFila, type ItemFila, type LinhaFila, type ResultadoFila, type ResultadoDrenagem } from "@/lib/filaWhatsapp";

const invocar: InvocarFila = corpo => supabase.functions.invoke("fila-whatsapp", { body: corpo });

export const enfileirarWhatsApp = (itens: ItemFila[]): Promise<ResultadoFila[]> => enfileirar(itens, invocar);

let emAndamento: Promise<ResultadoDrenagem> | null = null;
const observadores = new Set<() => void>();

/** Um único envio da fila por aba; chamadas repetidas reaproveitam o que já está rodando. */
export function iniciarEnvioDaFila(aoMudar: () => void): Promise<ResultadoDrenagem> {
  observadores.add(aoMudar);
  if (!emAndamento) {
    emAndamento = drenarFila(invocar, () => observadores.forEach(fn => fn())).finally(() => {
      emAndamento = null;
      observadores.clear();
    });
  }
  return emAndamento;
}

/** Situação das mensagens de uma referência (sem telefone nem texto, que a tela não lê). */
export async function lerFilaWhatsApp(prefixoReferencia: string): Promise<LinhaFila[]> {
  const { data, error } = await (supabase as any)
    .from("whatsapp_fila")
    .select("id,origem,referencia,status,previsto_para,enviado_em,erro,created_at")
    .like("referencia", `${prefixoReferencia}%`)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  return (data ?? []) as LinhaFila[];
}
