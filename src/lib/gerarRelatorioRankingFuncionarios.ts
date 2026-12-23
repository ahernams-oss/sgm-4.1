import { addHeader } from "@/lib/cabecalhoRelatoriosOs";
import { deliverFile } from "@/lib/downloadArquivo";
import type { CriterioRanking, LinhaRankingFuncionario } from "@/lib/rankingFuncionariosOs";

export interface RelatorioRankingFuncionarios {
  criterio: CriterioRanking;
  linhas: LinhaRankingFuncionario[];
  periodoLabel: string;
  filtroLabel: string;
  totalOs: number;
}

const TITULOS: Record<CriterioRanking, string> = {
  pontos: "Ranking de Funcionários — Por Pontos",
  quantidade: "Ranking de Funcionários — Por Quantidade de OS",
};
export const LEGENDA_PONTOS = "Pontuação por complexidade da OS: Baixa = 1 pt · Média = 3 pts · Alta = 5 pts";

/** Cabeçalho e linhas da tabela, iguais no PDF e no Excel. */
export function tabelaRanking(criterio: CriterioRanking, linhas: LinhaRankingFuncionario[]): { head: string[]; body: (string | number)[][] } {
  if (criterio === "pontos") {
    return {
      head: ["Posição", "Funcionário", "Cargo", "OS Baixa", "OS Média", "OS Alta", "Total de OS", "Pontos"],
      body: linhas.map((l, i) => [i + 1, l.nome, l.cargo, l.baixa, l.media, l.alta, l.total, l.pontos]),
    };
  }
  return {
    head: ["Posição", "Funcionário", "Cargo", "Total de OS", "Concluídas", "Em aberto", "Pontos"],
    body: linhas.map((l, i) => [i + 1, l.nome, l.cargo, l.total, l.concluidas, l.abertas, l.pontos]),
  };
}

const nomeArquivo = (criterio: CriterioRanking, ext: string) =>
  `Ranking_Funcionarios_${criterio === "pontos" ? "Pontos" : "Quantidade"}_${new Date().toISOString().slice(0, 10)}.${ext}`;

export async function downloadPdfRankingFuncionarios(r: RelatorioRankingFuncionarios) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ compress: true });
  const subtitulo = `${r.linhas.length} funcionário(s) · ${r.totalOs} OS no período`;
  const filtros = `${r.periodoLabel} | ${r.filtroLabel}`;
  let y = addHeader(doc, TITULOS[r.criterio], subtitulo, filtros);
  const topo = y;
  if (r.criterio === "pontos") {
    doc.setFontSize(8);
    doc.setTextColor(90, 90, 90);
    doc.text(LEGENDA_PONTOS, 14, y + 2);
    y += 6;
  }
  const { head, body } = tabelaRanking(r.criterio, r.linhas);
  const numericas = Object.fromEntries(head.map((_, i) => [i, { halign: i === 1 || i === 2 ? "left" : "center" }])) as Record<number, { halign: "left" | "center" }>;
  autoTable(doc, {
    startY: y,
    head: [head],
    body: body.length ? body : [[{ content: "Nenhum funcionário com OS no período", colSpan: head.length, styles: { halign: "center" } }]],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 107], textColor: 255, halign: "center" },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: { ...numericas, [head.length - (r.criterio === "pontos" ? 1 : 4)]: { halign: "center", fontStyle: "bold" } },
    margin: { top: topo, left: 14, right: 14, bottom: 18 },
    didDrawPage: (d) => {
      if (d.pageNumber > 1) addHeader(doc, TITULOS[r.criterio], subtitulo, filtros);
    },
  });
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`Página ${i} de ${paginas}`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 8, { align: "center" });
  }
  await deliverFile(doc.output("blob"), nomeArquivo(r.criterio, "pdf"));
}

export async function downloadExcelRankingFuncionarios(r: RelatorioRankingFuncionarios) {
  const XLSX = await import("xlsx");
  const { head, body } = tabelaRanking(r.criterio, r.linhas);
  const aoa: (string | number)[][] = [[TITULOS[r.criterio]], [r.periodoLabel], [r.filtroLabel]];
  if (r.criterio === "pontos") aoa.push([LEGENDA_PONTOS]);
  aoa.push([], head, ...body);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = head.map((_, i) => ({ wch: i === 1 ? 42 : i === 2 ? 30 : 13 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Ranking");
  const dados = XLSX.write(wb, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
  await deliverFile(new Blob([dados], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nomeArquivo(r.criterio, "xlsx"));
}
