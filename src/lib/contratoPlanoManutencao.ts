/** Números de contrato cadastrados no cliente, sem vazios nem repetidos. */
export function numerosContratoCliente(
  cliente: { contratos?: Array<{ numero?: string | null }> | null } | null | undefined,
): string[] {
  const numeros = (cliente?.contratos ?? [])
    .map((c) => (c?.numero ?? "").trim())
    .filter((n) => n !== "");
  return [...new Set(numeros)];
}

/**
 * Contrato a preencher ao escolher o cliente: o único cadastrado; com vários
 * (ou nenhum) fica em branco para o usuário escolher, sem herdar o do cliente anterior.
 */
export function contratoAoEscolherCliente(numeros: string[]): string {
  return numeros.length === 1 ? (numeros[0] ?? "") : "";
}
