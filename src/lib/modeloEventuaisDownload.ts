export const nomeModeloEventuais = "modelo_servicos_eventuais.xlsx";
const mimeExcel = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function carregarModeloEventuais(signal?: AbortSignal): Promise<Blob> {
  const resposta = await fetch(`/downloads/${nomeModeloEventuais}`, signal ? { signal } : {});
  if (!resposta.ok) throw new Error("Não foi possível carregar a planilha modelo. Tente novamente.");
  const bytes = new Uint8Array(await resposta.arrayBuffer());
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    throw new Error("O arquivo recebido não é uma planilha válida. Tente novamente.");
  }
  return new Blob([bytes], { type: mimeExcel });
}

export function baixarModeloEventuais(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeModeloEventuais;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}