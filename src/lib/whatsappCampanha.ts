export const DESTINATARIOS_POR_CHAMADA = 1;

/** Uma espera de até 180 s por chamada: duas esperas seguidas estourariam o tempo da função. */
export function loteCampanhaWhatsApp(total: number, inicioAtual: number, tamanho = DESTINATARIOS_POR_CHAMADA) {
  const totalSeguro = Math.max(0, Math.floor(total));
  const inicio = Math.min(totalSeguro, Math.max(0, Math.floor(inicioAtual)));
  const fim = Math.min(totalSeguro, inicio + Math.max(1, Math.floor(tamanho)));
  return { inicio, fim, processados: fim, pendente: fim < totalSeguro };
}
