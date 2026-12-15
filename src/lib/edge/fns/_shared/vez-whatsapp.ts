// Vez na fila do WhatsApp para envios pedidos pela tela.
// O intervalo de segurança (12 a 180 s, mais a fila) pode passar do tempo máximo que uma
// requisição fica aberta (erro 524). Por isso, quando a espera é longa, o servidor devolve
// o horário reservado num token assinado e a tela volta depois dele; o horário nunca é
// encurtado, e o token só vale para a mesma mensagem e o mesmo destino.
import { aguardarEnvioWhatsApp, reservarEnvioWhatsApp } from "@/lib/whatsappPacing";
import { gerarToken, lerToken } from "@/lib/edge/fns/_shared/token-assinado";

const ESCOPO = "vez-whatsapp";
/** Espera máxima dentro de uma requisição; acima disso a tela aguarda e chama de novo. */
export const ESPERA_MAXIMA_NA_REQUISICAO_MS = 20_000;
const FOLGA_TOKEN_SEGUNDOS = 300;

export type EtapaEnvio = "texto" | "documento";
export type Continuacao = { etapa: EtapaEnvio; liberadoEm: number };
export type Vez =
  | { pronto: true }
  | { pronto: false; liberadoEm: number; esperaMs: number; continuar: string };

/** Identifica a mensagem (destino e conteúdo) sem guardar o conteúdo no token. */
export async function impressaoEnvio(partes: unknown[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(partes.map(p => String(p ?? ""))));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, b => b.toString(16).padStart(2, "0")).join("");
}

/** Lê o token devolvido numa chamada anterior; null se for de outra mensagem, inválido ou vencido. */
export async function lerContinuacao(token: unknown, impressao: string): Promise<Continuacao | null> {
  const sujeito = await lerToken(ESCOPO, token);
  if (!sujeito) return null;
  try {
    const { i, e, l } = JSON.parse(sujeito);
    if (i !== impressao || (e !== "texto" && e !== "documento") || typeof l !== "number") return null;
    return { etapa: e, liberadoEm: l };
  } catch {
    return null;
  }
}

const dormir = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * `bloquear` (chamadas do próprio servidor) mantém a espera inteira na requisição.
 * Para a tela, espera no máximo ESPERA_MAXIMA_NA_REQUISICAO_MS e devolve a continuação.
 */
export async function vezDoEnvio(o: {
  etapa: EtapaEnvio;
  impressao: string;
  continuacao: Continuacao | null;
  bloquear: boolean;
}): Promise<Vez> {
  const reservado = o.continuacao?.etapa === o.etapa ? o.continuacao.liberadoEm : null;
  if (reservado === null && o.bloquear) {
    await aguardarEnvioWhatsApp();
    return { pronto: true };
  }
  const liberadoEm = reservado ?? (await reservarEnvioWhatsApp());
  const esperaMs = Math.max(0, liberadoEm - Date.now());
  if (o.bloquear || esperaMs <= ESPERA_MAXIMA_NA_REQUISICAO_MS) {
    if (esperaMs > 0) await dormir(esperaMs);
    return { pronto: true };
  }
  const continuar = await gerarToken(
    ESCOPO,
    JSON.stringify({ i: o.impressao, e: o.etapa, l: liberadoEm }),
    Math.ceil(esperaMs / 1000) + FOLGA_TOKEN_SEGUNDOS,
  );
  return { pronto: false, liberadoEm, esperaMs, continuar };
}

/** Corpo da resposta 202 enquanto o envio aguarda a vez. */
export function corpoAguardando(vez: Extract<Vez, { pronto: false }>) {
  return {
    success: false,
    aguardando: true,
    esperaMs: Math.max(0, vez.esperaMs - ESPERA_MAXIMA_NA_REQUISICAO_MS / 2),
    continuar: vez.continuar,
  };
}
