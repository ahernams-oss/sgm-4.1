export const TELEFONE_NOVO_CANDIDATO = "+55 ";

/** O prefixo sozinho não transforma um telefone opcional em número cadastrado. */
export function telefoneNovoCandidato(telefone: string): string {
  return telefone.replace(/\D/g, "") === "55" ? "" : telefone;
}