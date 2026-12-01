import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { addHeader } from "./cabecalhoRelatoriosOs";
import { estruturaComContagem, type ClienteEstrutura } from "./mapeamentoEstrutura";

export function criarPdfEstruturaContagem(clientes: ClienteEstrutura[], orientacao: "p" | "l") {
  const { grupos, totalSetores } = estruturaComContagem(clientes);
  const doc = new jsPDF({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
  const inicio = addHeader(doc, "ESTRUTURA — CONTAGEM DE SETORES", `Total geral: ${totalSetores} setor(es)`, `${clientes.length} cliente(s)`);
  const body: (string | number)[][] = [];
  const subtotais = new Set<number>();
  for (const grupo of grupos) {
    for (const linha of grupo.linhas) body.push([linha.cliente, linha.local, linha.pavimento, linha.setor]);
    subtotais.add(body.length);
    body.push([grupo.cliente, grupo.local, "Total de setores do local", grupo.totalSetores]);
  }
  autoTable(doc, {
    startY: inicio, margin: { top: 14, bottom: 18 },
    head: [["Cliente", "Local", "Pavimento", "Setor"]], body,
    foot: [["TOTAL GERAL DE SETORES", "", "", totalSetores]], showFoot: "lastPage",
    styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [30, 58, 107], textColor: 255 },
    footStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
    didParseCell: (data) => {
      if (data.section === "body" && subtotais.has(data.row.index)) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = [235, 240, 247];
      }
    },
  });
  for (let pagina = 1; pagina <= doc.getNumberOfPages(); pagina++) {
    doc.setPage(pagina); doc.setFontSize(8); doc.setTextColor(150);
    doc.text(`Página ${pagina} de ${doc.getNumberOfPages()}`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 8, { align: "center" });
  }
  return doc;
}

export function criarExcelEstruturaContagem(clientes: ClienteEstrutura[]) {
  const { grupos, totalSetores } = estruturaComContagem(clientes);
  const wb = new ExcelJS.Workbook();
  const estrutura = wb.addWorksheet("Estrutura", { views: [{ state: "frozen", ySplit: 1 }] });
  estrutura.columns = [
    { header: "Cliente", key: "cliente", width: 55 }, { header: "Local", key: "local", width: 45 },
    { header: "Pavimento", key: "pavimento", width: 30 }, { header: "Setor", key: "setor", width: 45 },
    { header: "Registro de setor", key: "quantidade", width: 15, hidden: true },
  ];
  const resumo = wb.addWorksheet("Setores por Local", { views: [{ state: "frozen", ySplit: 1 }] });
  resumo.columns = [{ header: "Cliente", width: 55 }, { header: "Local", width: 45 }, { header: "Quantidade de setores", width: 24 }];
  for (const grupo of grupos) {
    const primeira = estrutura.rowCount + 1;
    for (const linha of grupo.linhas) estrutura.addRow(linha);
    resumo.addRow([grupo.cliente, grupo.local, { formula: `SUM('Estrutura'!E${primeira}:E${estrutura.rowCount})`, result: grupo.totalSetores }]);
  }
  const fimResumo = resumo.rowCount;
  const total = resumo.addRow(["TOTAL GERAL DE SETORES", "", { formula: fimResumo > 1 ? `SUM(C2:C${fimResumo})` : "0", result: totalSetores }]);
  total.font = { name: "Arial", bold: true };
  for (const ws of [estrutura, resumo]) {
    ws.eachRow(row => {
      row.eachCell(cell => {
        cell.font = { name: "Arial", size: 11, ...(row.number === total.number && ws === resumo ? { bold: true } : {}) };
        cell.alignment = { vertical: "top", wrapText: true };
      });
    });
    ws.getRow(1).eachCell(cell => {
      cell.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A6B" } };
    });
  }
  estrutura.autoFilter = `A1:D${estrutura.rowCount}`;
  resumo.autoFilter = `A1:C${fimResumo}`;
  wb.calcProperties.fullCalcOnLoad = true;
  return wb;
}