// Fila de WhatsApp vista pela tela: a mensagem é guardada no servidor, que devolve a previsão
// de envio; a tela não fica presa ao intervalo de segurança e confirma depois, lendo a fila.
export interface ItemFila { telefone: string; mensagem: string; origem: string; referencia: string }
export interface ResultadoFila { success: boolean; id?: string; previstoPara?: string; error?: string }
export interface LinhaFila {
  id: string; origem: string; referencia: string;
  status: "pendente" | "enviando" | "enviado" | "falhou" | "cancelado";
  previsto_para: string; enviado_em: string | null; erro: string | null; created_at?: string;
}
export type InvocarFila = (corpo: Record<string, unknown>) => Promise<{ data: any; error: { message: string; status?: number } | null }>;
export type ResultadoDrenagem =
  | { tipo: "concluida" }
  | { tipo: "interrompida"; erro: string; autorizacao: boolean };

function interrupcaoFila(erro: string, status?: number): ResultadoDrenagem {
  const autorizacao = status === 401 || status === 403;
  return { tipo: "interrompida", autorizacao, erro: autorizacao
    ? "O envio parou porque sua sessão perdeu a autorização. Saia e entre novamente no SGM, depois abra este processo para retomar as mensagens pendentes."
    : `O envio da fila foi interrompido: ${erro}. As mensagens pendentes continuam guardadas e serão retomadas nesta tela.` };
}

const FALHA_FILA = "Não foi possível colocar a mensagem na fila.";

/** Um resultado por item, na mesma ordem; nunca lança. */
export async function enfileirar(itens: ItemFila[], invocar: InvocarFila): Promise<ResultadoFila[]> {
  if (itens.length === 0) return [];
  const falha = (error: string) => itens.map(() => ({ success: false, error }));
  try {
    const { data, error } = await invocar({ acao: "enfileirar", itens });
    if (error) return falha(error.message || FALHA_FILA);
    if (!data?.success || !Array.isArray(data.itens) || data.itens.length !== itens.length) return falha(data?.error || FALHA_FILA);
    return data.itens;
  } catch (e) {
    return falha(e instanceof Error ? e.message : FALHA_FILA);
  }
}

const ESPERA_MAXIMA_MS = 30_000;

/**
 * Envia as mensagens da fila, uma por chamada, aguardando o intervalo indicado pelo servidor.
 * Para quando a fila esvazia ou o servidor falha; o que sobrar continua guardado na fila.
 */
export async function drenarFila(
  invocar: InvocarFila,
  aoMudar: () => void = () => {},
  dormir: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
  maxEtapas = 400,
): Promise<ResultadoDrenagem> {
  for (let i = 0; i < maxEtapas; i++) {
    let data: any;
    try {
      const r = await invocar({ acao: "processar" });
      if (r.error) return interrupcaoFila(r.error.message, r.error.status);
      data = r.data;
    } catch (erro) {
      return interrupcaoFila(erro instanceof Error ? erro.message : "Sem conexão com o serviço");
    }
    if (!data?.success) return interrupcaoFila(data?.error || "O serviço não confirmou o processamento");
    if (data.vazia) return { tipo: "concluida" };
    aoMudar();
    const espera = Number(data.esperaMs) || 0;
    if (espera > 0) await dormir(Math.min(ESPERA_MAXIMA_MS, Math.max(1000, espera) + 500));
  }
  return interrupcaoFila("O processamento atingiu o limite desta rodada");
}

export type SituacaoEnvio =
  | { tipo: "nenhum" }
  | { tipo: "fila"; previsao: string }
  | { tipo: "enviado"; em: string }
  | { tipo: "falhou"; erro: string };

/** A fila prevalece; sem registro nela, vale a confirmação antiga gravada no cadastro. */
export function situacaoEnvio(linha: LinhaFila | undefined, enviadoEmLegado?: string): SituacaoEnvio {
  if (linha) {
    if (linha.status === "enviado" && linha.enviado_em) return { tipo: "enviado", em: linha.enviado_em };
    if (linha.status === "pendente" || linha.status === "enviando") return { tipo: "fila", previsao: linha.previsto_para };
    return { tipo: "falhou", erro: linha.erro || "Envio não confirmado." };
  }
  return enviadoEmLegado ? { tipo: "enviado", em: enviadoEmLegado } : { tipo: "nenhum" };
}

/** Situação conjunta de várias mensagens do mesmo aviso: falha aparece primeiro; "enviado" só com todas enviadas. */
export function situacaoEnvioVarios(linhas: LinhaFila[], enviadoEmLegado?: string): SituacaoEnvio {
  if (linhas.length === 0) return situacaoEnvio(undefined, enviadoEmLegado);
  const sits = linhas.map((l) => situacaoEnvio(l));
  const falhas = sits.flatMap((s) => (s.tipo === "falhou" ? [s.erro] : []));
  if (falhas.length) return { tipo: "falhou", erro: Array.from(new Set(falhas)).join("; ") };
  const previsoes = sits.flatMap((s) => (s.tipo === "fila" ? [s.previsao] : []));
  if (previsoes.length) return { tipo: "fila", previsao: previsoes.sort().at(-1)! };
  const envios = sits.flatMap((s) => (s.tipo === "enviado" ? [s.em] : []));
  return envios.length ? { tipo: "enviado", em: envios.sort().at(-1)! } : { tipo: "nenhum" };
}

export const naFila = (linhas: LinhaFila[]) => linhas.some(l => l.status === "pendente" || l.status === "enviando");
