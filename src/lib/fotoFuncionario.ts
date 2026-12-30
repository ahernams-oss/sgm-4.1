// Foto do funcionário (cadastro e ficha do Portal): sempre guardada reduzida,
// porque fica dentro do próprio registro e é carregada junto com a lista.
import { lerArquivoBase64 } from "@/lib/compressFile";

const OPCOES = { maxDimensao: 480, qualidade: 0.8 };

/** Lê a imagem escolhida já reduzida para o tamanho de foto de cadastro. */
export function fotoDoArquivo(file: File): Promise<string> {
  return lerArquivoBase64(file, OPCOES);
}

/** Reduz uma foto já gravada como data URL; devolve a original se não for imagem legível. */
export async function reduzirFoto(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith("data:image/")) return dataUrl;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    return await fotoDoArquivo(new File([blob], "foto", { type: blob.type }));
  } catch {
    return dataUrl;
  }
}
