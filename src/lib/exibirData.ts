/**
 * Data para exibição: AAAA-MM-DD vira DD/MM/AAAA sem passar por fuso horário
 * (o dia gravado é o dia mostrado). Com hora diferente de meia-noite, mostra
 * também a hora no horário de Brasília. Texto fora desse padrão fica como está.
 */
export function exibirData(valor?: string | null, vazio = "-"): string {
  const texto = (valor ?? "").trim();
  if (!texto) return vazio;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(.*))?$/.exec(texto);
  if (!m) return texto;
  const dia = `${m[3]}/${m[2]}/${m[1]}`;
  const semHora = m[4] === undefined || (m[4] === "00" && m[5] === "00" && (m[6] ?? "00") === "00");
  if (semHora) return dia;
  const fuso = (m[7] ?? "").trim();
  if (!/^(Z|[+-]\d{2}(:?\d{2})?)$/.test(fuso.replace(/^\.\d+/, ""))) return `${dia} ${m[4]}:${m[5]}`;
  const d = new Date(texto.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return `${dia} ${m[4]}:${m[5]}`;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");
}

/** Período "início a fim"; sem uma das datas, o texto de vazio. */
export function exibirPeriodo(inicio?: string | null, fim?: string | null, vazio = "-"): string {
  return inicio && fim ? `${exibirData(inicio)} a ${exibirData(fim)}` : vazio;
}

/** Competência AAAA-MM (ou data completa) exibida como MM/AAAA. */
export function exibirCompetencia(valor?: string | null, vazio = "-"): string {
  const m = /^(\d{4})-(\d{2})/.exec((valor ?? "").trim());
  return m ? `${m[2]}/${m[1]}` : (valor ?? "").trim() || vazio;
}
