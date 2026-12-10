import type { jsPDF } from "jspdf";
import { addHeader } from "./cabecalhoRelatoriosOs";

type OrdemComTipo = { tipoOs?: { descricao?: string; sigla?: string } | null };
export type QuantidadeTipoOs = { nome: string; qtd: number; percentual: number };

/** Counts the report's orders, including zero-value and unclassified orders. */
export function quantidadesPorTipoOs(ordens: readonly OrdemComTipo[]): QuantidadeTipoOs[] {
  const mapa = new Map<string, { nome: string; qtd: number }>();
  for (const ordem of ordens) {
    const nome = ordem.tipoOs?.descricao?.trim() || ordem.tipoOs?.sigla?.trim() || "Sem tipo informado";
    const chave = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
    const grupo = mapa.get(chave) ?? { nome, qtd: 0 };
    grupo.qtd++;
    mapa.set(chave, grupo);
  }
  return Array.from(mapa.values())
    .map(grupo => ({ ...grupo, percentual: grupo.qtd * 100 / ordens.length }))
    .sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Native PDF bars avoid canvas/image loading and paginate long labels safely. */
export function adicionarGraficoTiposOs(doc: jsPDF, grupos: QuantidadeTipoOs[], cliente: string, periodo: string): void {
  if (!grupos.length) return;
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const total = grupos.reduce((soma, grupo) => soma + grupo.qtd, 0);
  const max = Math.max(...grupos.map(grupo => grupo.qtd));
  const labelWidth = (pw - 28) * 0.36;
  const barX = 14 + labelWidth + 4;
  const barWidth = pw - 14 - barX - 32;
  const novaPagina = () => {
    doc.addPage();
    let y = addHeader(doc, "Quantidade de O.S. por tipo", cliente, periodo);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(`Total de O.S. no relatório: ${total}`, 14, y + 5);
    y += 17;
    doc.setFont("helvetica", "normal");
    doc.text("Tipo de O.S.", 14, y);
    doc.text("Quantidade / %", pw - 14, y, { align: "right" });
    return y + 8;
  };
  let y = novaPagina();
  let indice = 0;
  for (const grupo of grupos) {
    doc.setFontSize(10);
    const linhas = doc.splitTextToSize(grupo.nome, labelWidth) as string[];
    const altura = Math.max(14, linhas.length * 4.5 + 6);
    if (y + altura > ph - 22) y = novaPagina();
    doc.setFillColor(240, 243, 248);
    doc.rect(barX, y, barWidth, 7, "F");
    if (indice % 2 === 0) doc.setFillColor(30, 58, 107);
    else doc.setFillColor(234, 126, 34);
    doc.rect(barX, y, barWidth * grupo.qtd / max, 7, "F");
    doc.setTextColor(30, 30, 30);
    doc.text(linhas, 14, y + 4, { lineHeightFactor: 1.25 });
    const pct = grupo.percentual.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    doc.text(`${grupo.qtd} / ${pct}%`, pw - 14, y + 5, { align: "right" });
    y += altura;
    indice++;
  }
}