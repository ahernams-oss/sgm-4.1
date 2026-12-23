/** A exceção de edição vale só para Diretor Geral e Coordenador Administrativo, não para todo cargo de acesso total. */
export function podeEditarRequisicaoPessoal(status: string, editaQualquerStatus: boolean): boolean {
  return editaQualquerStatus || !["Aprovada", "Reprovada", "Concluída", "Cancelada"].includes(status);
}
