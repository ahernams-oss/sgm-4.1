/** Only the WhatsApp field is eligible; never fall back to the ordinary phone. */
export function telefoneWhatsappCesta(valor: string | null | undefined): string | null {
  const digitos = (valor ?? "").replace(/\D/g, "");
  if (/^\d{10,11}$/.test(digitos)) return `55${digitos}`;
  return /^55\d{10,11}$/.test(digitos) ? digitos : null;
}

export type ResultadoEnvioCesta = { status: "aceito" | "falhou" | "incerto"; mensagem: string };