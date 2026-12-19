import { cpfDocumentacao } from "./inicioDocumentacaoCandidato";

export type DocumentoPortalResumo = {
  cpf?: string | null;
  status?: string | null;
  processo_seletivo_id?: string | null;
};

type CandidatoResumo = { cpf?: string; nome: string };

/**
 * Candidatos com documentação aprovada: enviaram ao menos um documento pelo portal
 * e nenhum deles está pendente ou reprovado. Documento de outro processo não conta.
 */
export function candidatosComDocumentosAprovados<T extends CandidatoResumo>(
  processoId: string,
  candidatos: readonly T[],
  documentos: readonly DocumentoPortalResumo[],
): T[] {
  return candidatos.filter(candidato => {
    const cpf = cpfDocumentacao(candidato.cpf);
    if (!cpf) return false;
    const doCandidato = documentos.filter(
      doc =>
        cpfDocumentacao(doc.cpf ?? "") === cpf &&
        (!doc.processo_seletivo_id || doc.processo_seletivo_id === processoId),
    );
    return doCandidato.length > 0 && doCandidato.every(doc => doc.status === "aprovado");
  });
}
