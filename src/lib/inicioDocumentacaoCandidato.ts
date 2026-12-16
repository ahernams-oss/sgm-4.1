type CandidatoDocumentacao = {
  cpf?: string;
  lgpdAceite?: boolean;
  portalConcluidoEm?: string;
  documentos?: { entregue?: boolean; anexo?: { nome?: string; base64?: string } }[];
};

export function cpfDocumentacao(cpf = ""): string {
  return cpf.replace(/\D/g, "");
}

/** Link enviado não é evidência de preenchimento pelo candidato. */
export function iniciouDocumentacaoCandidato(
  candidato: CandidatoDocumentacao,
  cpfsComAtividade: ReadonlySet<string>,
): boolean {
  const cpf = cpfDocumentacao(candidato.cpf);
  return Boolean(
    (cpf && cpfsComAtividade.has(cpf)) ||
    candidato.lgpdAceite ||
    candidato.portalConcluidoEm ||
    candidato.documentos?.some(doc => doc.entregue || doc.anexo?.nome || doc.anexo?.base64),
  );
}