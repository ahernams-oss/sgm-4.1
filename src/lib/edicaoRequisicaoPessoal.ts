/** A exceção de edição é exclusiva do Diretor Geral, não de todo cargo de acesso total. */
export function podeEditarRequisicaoPessoal(status: string, isDiretor: boolean): boolean {
  return isDiretor || !["Aprovada", "Reprovada", "Concluída", "Cancelada"].includes(status);
}