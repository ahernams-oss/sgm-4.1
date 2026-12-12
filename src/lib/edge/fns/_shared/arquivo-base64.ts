import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Baixa um arquivo do storage com o cliente já autorizado da função e devolve os
 * bytes em base64, para o chamador abrir uma cópia na memória do navegador.
 *
 * Não gera link assinado: um link continua servindo o arquivo mesmo depois que a
 * pessoa perde o acesso, e é isso que evita aqui.
 */
export async function arquivoEmBase64(
  sb: SupabaseClient,
  bucket: string,
  path: string,
): Promise<{ base64: string; tipo: string } | null> {
  const { data, error } = await sb.storage.from(bucket).download(path);
  if (error || !data) return null;

  const bytes = new Uint8Array(await data.arrayBuffer());
  let bin = "";
  const BLOCO = 0x8000;
  for (let i = 0; i < bytes.length; i += BLOCO) {
    bin += String.fromCharCode(...bytes.subarray(i, i + BLOCO));
  }
  return { base64: btoa(bin), tipo: data.type || "application/octet-stream" };
}
