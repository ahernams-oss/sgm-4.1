/** Only the WhatsApp field is eligible; never fall back to the ordinary phone. */
export function telefoneWhatsappCesta(valor: string | null | undefined): string | null {
  const digitos = (valor ?? "").replace(/\D/g, "");
  if (/^\d{10,11}$/.test(digitos)) return `55${digitos}`;
  return /^55\d{10,11}$/.test(digitos) ? digitos : null;
}

export type ResultadoEnvioCesta = { status: "aceito" | "falhou" | "incerto"; mensagem: string };

/** Fixed campaign announcement sent before every card; keep the wording exactly as approved. */
export const MENSAGEM_CESTA_NATAL = [
  "Olá, Colaboradores Lasant!",
  "",
  "Preparamos uma cesta de Natal para cada colaborador, como agradecimento pela dedicação e pelo trabalho ao longo do ano.",
  "",
  "Para retirar sua cesta, tenha em mãos um documento de identificação com foto em que conste o seu CPF. O documento será solicitado no momento da entrega.",
  "",
  "Desejamos a você e à sua família um",
  "",
  "Feliz Natal! 🎁",
  "",
  "LASANT CONSTRUÇÕES - 2026",
].join("\n");
/**
 * Pause after the card at `indice` (0-based) in a batch, to avoid WhatsApp spam blocks:
 * 10 s between cards, and 90–150 s after every 5th card. `aleatorio` returns 0..1.
 */
export function pausaEnvioCestaMs(indice: number, aleatorio: () => number = Math.random): number {
  if ((indice + 1) % 5 !== 0) return 10_000;
  return Math.round(90_000 + aleatorio() * 60_000);
}
