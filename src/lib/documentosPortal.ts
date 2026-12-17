type DocumentoPortal = { nome?: string; anexo?: { base64?: string } };

/** Identifica o processo salvo, sem confundir seu número com o da RP. */
export function mensagemDocumentosPortal(
  evento: string, candidato: string,
  processo: { numero?: number | null; data_criacao?: string | null },
  data?: string,
): string {
  const ano = processo.data_criacao?.split("/")[2];
  const numero = processo.numero == null ? "Não informado" :
    `${String(processo.numero).padStart(2, "0")}${ano ? `-${ano}` : ""}`;
  return `*Processo Seletivo — ${evento}*\nProcesso seletivo Nº: ${numero}\nCandidato: ${candidato || "-"}` +
    (data ? `\nData: ${data}` : "");
}

/** Only additions/replacements of real attachments count as partial sends. */
export function documentosEnviadosPortal(antes: DocumentoPortal[], depois: DocumentoPortal[]): string[] {
  return depois.filter((doc) => doc.anexo?.base64 &&
    !antes.some((anterior) => anterior.nome === doc.nome && anterior.anexo?.base64 === doc.anexo?.base64))
    .map((doc) => doc.nome || "Documento");
}

export function eventosDocumentosPortal(antes: Record<string, unknown>, depois: Record<string, unknown>): string[] {
  const anteriores = Array.isArray(antes['documentos']) ? antes['documentos'] : [];
  const atuais = Array.isArray(depois['documentos']) ? depois['documentos'] : [];
  const enviados = documentosEnviadosPortal(anteriores, atuais);
  const eventos = enviados.length ? [`Envio parcial de documentos: ${enviados.join(", ")}`] : [];
  if (depois['portalConcluidoEm'] && depois['portalConcluidoEm'] !== antes['portalConcluidoEm']) {
    eventos.push("Envio de documentos concluído pelo candidato");
  }
  return eventos;
}