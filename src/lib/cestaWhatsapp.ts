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
 * Campaign pacing (owner's rule, replaces the global 12–180 s queue for this module):
 * messages go in groups of 3, each 12–36 s apart; the first of the next group waits 10 s;
 * after every 24 cards a fixed 8-minute pause. `indice` counts messages in the run (0-based).
 */
export const CARTOES_ATE_PAUSA_CESTA = 24;
/** Every card is two sends: the orientation message and the PDF card. */
export const ENVIOS_POR_CARTAO_CESTA = 2;
const ENVIOS_ATE_PAUSA_CESTA = CARTOES_ATE_PAUSA_CESTA * ENVIOS_POR_CARTAO_CESTA;
const SEGUNDOS_DE_PAUSA_CESTA = 480;

export function intervaloCampanhaCestaSegundos(indice: number, aleatorio: () => number = Math.random): number {
  const n = Math.max(0, Math.floor(indice));
  if (n === 0) return 0;
  if (n % ENVIOS_ATE_PAUSA_CESTA === 0) return SEGUNDOS_DE_PAUSA_CESTA;
  if (n % 3 === 0) return 10;
  const fator = Math.min(1, Math.max(0, aleatorio()));
  return Math.min(36, Math.floor(12 + fator * 25));
}
