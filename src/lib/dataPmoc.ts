/** Data gravada como AAAA-MM-DD (com ou sem hora) exibida como DD/MM/AAAA; outros textos ficam como estão. */
export function dataPmoc(valor?: string | null): string {
  const texto = (valor ?? "").trim();
  if (!texto) return "-";
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(texto);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : texto;
}

/** Período "início a fim"; sem uma das datas, "-". */
export function periodoPmoc(inicio?: string | null, fim?: string | null): string {
  return inicio && fim ? `${dataPmoc(inicio)} a ${dataPmoc(fim)}` : "-";
}
