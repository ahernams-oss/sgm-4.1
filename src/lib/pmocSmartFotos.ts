import { supabase } from "@/integrations/supabase/client";
import { tipoDoNome } from "@/lib/arquivoPrivado";

const BUCKET = "pmoc-smart-fotos";

function caminhoDaFoto(referencia: string): string | null {
  return referencia.startsWith(`${BUCKET}/`) ? referencia.slice(BUCKET.length + 1)
    : referencia.includes(`/storage/v1/object/public/${BUCKET}/`) ? referencia.split(`/storage/v1/object/public/${BUCKET}/`)[1] : null;
}

/**
 * Cópia da foto na memória desta aba: a permissão é conferida no download e nada
 * fica acessível por link depois que a aba é fechada.
 */
export async function fotoPmocSmartCopia(referencia: string): Promise<string> {
  const path = caminhoDaFoto(referencia);
  if (!path) return referencia;
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error("Não foi possível carregar a foto.");
  const blob = new Blob([await data.arrayBuffer()], { type: tipoDoNome(path) });
  return URL.createObjectURL(blob);
}

/**
 * Link curto para os PDFs, que usam a imagem na hora de montar o documento.
 */
export async function fotoPmocSmartUrl(referencia: string): Promise<string> {
  const path = caminhoDaFoto(referencia);
  if (!path) return referencia;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data?.signedUrl) throw new Error("Não foi possível carregar a foto.");
  return data.signedUrl;
}
