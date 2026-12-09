// Envio de arquivos do app para a pasta "Downloads" do dispositivo do usuário.
//
// Regras que este módulo garante:
// - o link de download é anexado ao documento antes do clique (Firefox exige);
// - a URL do blob é liberada somente depois de um atraso (liberação imediata
//   cancela o download em Firefox e Safari, e nada chega à pasta Downloads);
// - em celular, o compartilhamento nativo é oferecido primeiro, porque o iOS
//   salva pelo "Salvar em Arquivos" em vez de gravar direto na pasta.

const ATRASO_LIBERACAO_MS = 30_000;

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), ATRASO_LIBERACAO_MS);
}

export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
  const toque = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  // Android (inclusive o app instalado) grava blobs direto em Downloads; o
  // compartilhamento lá recusa PDF/Excel grandes e o arquivo não chegava.
  const android = typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
  if (toque && !android && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}

/** Converte URL http(s) ou data URL em Blob. Busca antes do clique para que o
 *  atributo download funcione: URLs de outro domínio são abertas em aba. */
export async function urlParaBlob(url: string): Promise<Blob> {
  if (url.startsWith("data:")) return dataUrlParaBlob(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error("Não foi possível baixar o arquivo.");
  return res.blob();
}

export async function baixarUrlComoArquivo(url: string, filename: string) {
  await deliverFile(await urlParaBlob(url), filename);
}

/** Salva um anexo já carregado em memória (data URL) sem esperar rede, para
 *  que o clique do usuário ainda valha como comando de download. */
export function baixarDataUrlComoArquivo(dataUrl: string, filename: string) {
  downloadBlob(dataUrlParaBlob(dataUrl), filename);
}

export function dataUrlParaBlob(dataUrl: string): Blob {
  const virgula = dataUrl.indexOf(",");
  if (virgula < 0) throw new Error("Anexo sem conteúdo.");
  const cabecalho = dataUrl.slice(0, virgula);
  const conteudo = dataUrl.slice(virgula + 1);
  const tipo = /^data:([^;,;]+)/.exec(cabecalho)?.[1] || "application/octet-stream";
  if (/;base64$/i.test(cabecalho)) {
    const binario = atob(conteudo);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new Blob([bytes], { type: tipo });
  }
  return new Blob([decodeURIComponent(conteudo)], { type: tipo });
}

/** Nome de arquivo sem caracteres que o sistema operacional recusa. */
export function nomeSeguroArquivo(nome: string, padrao = "arquivo"): string {
  const limpo = (nome || "").replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, " ").trim();
  return limpo || padrao;
}
