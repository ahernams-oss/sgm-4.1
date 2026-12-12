import { supabase } from "@/integrations/supabase/client";

/**
 * Abertura de arquivos privados sem link durável.
 *
 * Um link assinado continua servindo o arquivo enquanto estiver vivo, mesmo depois
 * que a pessoa perde o acesso. Aqui o arquivo é baixado com a sessão do próprio
 * usuário (a permissão é conferida nesse momento) e aberto como uma cópia que só
 * existe nesta aba do navegador.
 */

const TIPOS: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  xml: "application/xml",
  txt: "text/plain",
  csv: "text/csv",
  json: "application/json",
  zip: "application/zip",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
};

/** Tipo do arquivo a partir do nome, com fallback seguro. */
export function tipoDoNome(nome: string): string {
  const ext = (nome || "").split(".").pop()?.toLowerCase() || "";
  return TIPOS[ext] || "application/octet-stream";
}

/** Bytes recebidos do servidor de volta em Blob. */
export function blobDeBase64(base64: string, nome: string): Blob {
  const bin = atob(base64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: tipoDoNome(nome) });
}

/** Texto recebido do servidor de volta em string. */
export function textoDeBase64(base64: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
}

/** Cópia na memória a partir de bytes recebidos do servidor. */
export function urlDeBase64(base64: string, nome: string): string {
  return URL.createObjectURL(blobDeBase64(base64, nome));
}

/**
 * Abre uma cópia que só existe neste navegador. Devolve false quando o navegador
 * bloqueia a nova aba.
 */
export function abrirCopiaMemoria(url: string, nome: string, baixar = false): boolean {
  if (baixar) {
    const a = document.createElement("a");
    a.href = url;
    a.download = nome || "arquivo";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return true;
  }
  const janela = window.open(url, "_blank");
  // A aba nova precisa da cópia viva por um instante; depois ela é liberada.
  setTimeout(() => URL.revokeObjectURL(url), 120_000);
  return !!janela;
}

/**
 * Baixa o arquivo com a sessão do usuário (a permissão é conferida agora) e abre
 * uma cópia em memória. Devolve false quando o arquivo não está disponível.
 */
export async function abrirArquivoPrivado(
  bucket: string,
  path: string,
  nome: string,
  baixar = false,
): Promise<boolean> {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) return false;
  const blob = new Blob([await data.arrayBuffer()], { type: tipoDoNome(nome || path) });
  return abrirCopiaMemoria(URL.createObjectURL(blob), nome, baixar);
}
