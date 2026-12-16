export interface ResultadoEnvioWhatsapp {
  success: boolean;
  error?: string;
}

interface ConfirmacaoEnvioOptions<T extends ResultadoEnvioWhatsapp> {
  enviar: () => Promise<T>;
  registrar: (enviadoEm: string) => Promise<void>;
  agora?: () => string;
}

/** Registra a confirmação somente depois de o envio responder com sucesso. */
export async function confirmarEnvioWhatsapp<T extends ResultadoEnvioWhatsapp>({
  enviar,
  registrar,
  agora = () => new Date().toISOString(),
}: ConfirmacaoEnvioOptions<T>): Promise<T> {
  const resultado = await enviar();
  if (resultado.success) await registrar(agora());
  return resultado;
}
