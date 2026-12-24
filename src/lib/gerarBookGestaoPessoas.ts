import { addHeader, addFooter } from "@/lib/gerarRelatorioEstoque";
import { deliverFile } from "@/lib/downloadArquivo";
import type { TabelaBook } from "@/lib/bookGestaoPessoas";

export interface ArquivoBook {
  titulo: string;
  tabela: TabelaBook;
  /** Período e filtros aplicados, impressos abaixo do cabeçalho. */
  filtros: string;
  orientacao: "p" | "l";
}

const nomeArquivo = (titulo: string, ext: string) =>
  `${titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "")}_${new Date().toISOString().slice(0, 10)}.${ext}`;

export async function downloadPdfBook(a: ArquivoBook) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ compress: true, orientation: a.orientacao, unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const filtros = `${a.filtros}\n${a.tabela.body.length} registro(s)`;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const topo = 44 + (doc.splitTextToSize(filtros, pw - 28) as string[]).length * 4;
  const { head, body } = a.tabela;
  // Números ficam centralizados; a linha TOTAL sai em negrito.
  const colunas = Object.fromEntries(head.map((_, i) => [i, { halign: body.some((l) => typeof l[i] === "number") ? "center" : "left" }])) as Record<number, { halign: "left" | "center" }>;
  autoTable(doc, {
    startY: topo,
    head: [head],
    body: body.length ? body : [[{ content: "Nenhum registro encontrado para os filtros aplicados", colSpan: head.length, styles: { halign: "center" } }]],
    styles: { fontSize: head.length > 6 && a.orientacao === "p" ? 7 : 8, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [30, 58, 107], textColor: 255, halign: "center" },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: colunas,
    margin: { top: topo, left: 14, right: 14, bottom: 18 },
    didParseCell: (c) => { if (c.section === "body" && c.row.raw && (c.row.raw as unknown[])[0] === "TOTAL") c.cell.styles.fontStyle = "bold"; },
  });
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    await addHeader(doc, { title: a.titulo, subtitle: "Gestão de Pessoas", filters: filtros });
  }
  addFooter(doc);
  await deliverFile(doc.output("blob"), nomeArquivo(a.titulo, "pdf"));
}

export async function downloadExcelBook(a: ArquivoBook) {
  const XLSX = await import("xlsx");
  const { head, body } = a.tabela;
  const aoa: (string | number)[][] = [
    [a.titulo.toUpperCase()],
    [`Gerado em: ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`],
    [a.filtros],
    [`${body.length} registro(s)`],
    [],
    head,
    ...body,
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = head.map((h, i) => ({ wch: Math.min(48, Math.max(h.length + 2, ...body.slice(0, 500).map((l) => String(l[i] ?? "").length + 2))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, a.titulo.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  const dados = XLSX.write(wb, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
  await deliverFile(new Blob([dados], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nomeArquivo(a.titulo, "xlsx"));
}
