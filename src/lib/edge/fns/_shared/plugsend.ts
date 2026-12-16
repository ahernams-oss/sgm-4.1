// Destino e envio de texto pelo PlugSend, compartilhados pelo envio direto e pela fila.

/**
 * Detecta grupo (JID @g.us, id antigo "numero-timestamp" ou id longo) vs número.
 * Hífen sozinho não indica grupo: "(21) 99999-0000" é um telefone formatado.
 * Número brasileiro sem DDI (10 ou 11 dígitos) ganha o 55.
 */
export function destinoWhatsApp(telefone: unknown): string {
  const telefoneStr = String(telefone ?? "").trim();
  const apenasDigitos = telefoneStr.replace(/\D/g, "");
  const grupoAntigo = /^\d{8,15}-\d{8,12}$/.test(telefoneStr);
  const isGrupo = telefoneStr.includes("@g.us") || grupoAntigo || apenasDigitos.length > 15;
  if (!isGrupo) return apenasDigitos.length === 10 || apenasDigitos.length === 11 ? `55${apenasDigitos}` : apenasDigitos;
  if (telefoneStr.includes("@g.us")) return telefoneStr;
  return grupoAntigo ? `${telefoneStr}@g.us` : `${apenasDigitos}@g.us`;
}

/** Envia um texto; lança erro com a resposta do PlugSend quando ele recusa. */
export async function enviarTextoPlugSend(token: string, destino: string, texto: string): Promise<unknown> {
  const r = await fetch("https://plugsend.uazapi.com/send/text", {
    method: "POST",
    headers: { "Content-Type": "application/json", token },
    body: JSON.stringify({ number: destino, text: texto, linkPreview: true }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`PlugSend text [${r.status}]: ${t}`);
  try { return JSON.parse(t); } catch { return { raw: t }; }
}
