import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { addHeader } from "./cabecalhoRelatoriosOs";
import { estruturaPorPavimento, type ClienteEstrutura } from "./mapeamentoEstrutura";

export function criarPdfEstruturaPavimento(clientes: ClienteEstrutura[], orientacao: "p" | "l") {
  const doc = new jsPDF({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
  const inicio = addHeader(doc, "ESTRUTURA — SETORES POR PAVIMENTO", "Cliente / Local / Pavimento / Setores", `${clientes.length} cliente(s)`);
  const body: (string | number)[][] = [];
  const niveis: number[] = [];
  const adicionar = (texto: string, nivel: number, total: string | number = "") => {
    niveis.push(nivel); body.push([texto, total]);
  };
  for (const cliente of estruturaPorPavimento(clientes)) {
    adicionar(`Cliente: ${cliente.cliente}`, 0);
    if (!cliente.locais.length) adicionar("Nenhum local cadastrado", 1);
    for (const local of cliente.locais) {
      adicionar(`Local: ${local.local}`, 1);
      if (!local.pavimentos.length) adicionar("Nenhum pavimento cadastrado", 2);
      for (const pavimento of local.pavimentos) {
        adicionar(`Pavimento: ${pavimento.pavimento}`, 2);
        for (const setor of pavimento.setores) adicionar(setor, 3);
        if (!pavimento.setores.length) adicionar("Nenhum setor cadastrado", 3);
        adicionar("Total de setores por pavimento", 4, pavimento.totalSetores);
      }
    }
  }
  autoTable(doc, {
    startY: inicio, margin: { top: 14, bottom: 18 },
    head: [["Estrutura", "Total de setores"]], body,
    styles: { fontSize: 9, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [30, 58, 107], textColor: 255 },
    columnStyles: { 1: { cellWidth: 32, halign: "right" } },
    didParseCell: data => {
      if (data.section !== "body") return;
      const nivel = niveis[data.row.index] ?? 0;
      if (data.column.index === 0) data.cell.styles.cellPadding = { top: 2, bottom: 2, right: 2, left: 2 + Math.min(nivel, 3) * 6 };
      if (nivel !== 3) data.cell.styles.fontStyle = "bold";
      if (nivel === 0 || nivel === 4) data.cell.styles.fillColor = [235, 240, 247];
    },
  });
  for (let pagina = 1; pagina <= doc.getNumberOfPages(); pagina++) {
    doc.setPage(pagina); doc.setFontSize(8); doc.setTextColor(150);
    doc.text(`Página ${pagina} de ${doc.getNumberOfPages()}`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 8, { align: "center" });
  }
  return doc;
}

export function criarExcelEstruturaPavimento(clientes: ClienteEstrutura[]) {
  const wb = new ExcelJS.Workbook();
  const estrutura = wb.addWorksheet("Estrutura", { views: [{ state: "frozen", ySplit: 1 }] });
  estrutura.columns = [
    { header: "Cliente", width: 55 }, { header: "Local", width: 45 },
    { header: "Pavimento", width: 30 }, { header: "Setores", width: 55 },
    { header: "Total de setores por pavimento", width: 28 },
    { header: "Registro de setor", width: 15, hidden: true },
  ];
  const resumo = wb.addWorksheet("Setores por Pavimento", { views: [{ state: "frozen", ySplit: 1 }] });
  resumo.columns = [{ header: "Cliente", width: 55 }, { header: "Local", width: 45 }, { header: "Pavimento", width: 30 }, { header: "Total de setores", width: 24 }];
  for (const cliente of estruturaPorPavimento(clientes)) {
    estrutura.addRow([cliente.cliente]).font = { bold: true };
    for (const local of cliente.locais) {
      estrutura.addRow(["", local.local]).font = { bold: true };
      for (const pavimento of local.pavimentos) {
        estrutura.addRow(["", "", pavimento.pavimento]).font = { bold: true };
        const primeira = estrutura.rowCount + 1;
        for (const setor of pavimento.setores) estrutura.addRow(["", "", "", setor, "", 1]);
        if (!pavimento.setores.length) estrutura.addRow(["", "", "", "Nenhum setor cadastrado", "", 0]);
        const ultima = estrutura.rowCount;
        const subtotal = estrutura.addRow(["", "", "", "Total de setores por pavimento", { formula: `SUM(F${primeira}:F${ultima})`, result: pavimento.totalSetores }]);
        subtotal.font = { bold: true };
        resumo.addRow([cliente.cliente, local.local, pavimento.pavimento, { formula: `'Estrutura'!E${subtotal.number}`, result: pavimento.totalSetores }]);
      }
    }
  }
  for (const ws of [estrutura, resumo]) {
    ws.eachRow(row => row.eachCell(cell => {
      cell.font = { name: "Arial", size: 11, bold: cell.font?.bold ?? false };
      cell.alignment = { vertical: "top", wrapText: true };
      cell.numFmt = "#,##0;(#,##0);–";
    }));
    ws.getRow(1).eachCell(cell => {
      cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A6B" } };
    });
  }
  if (resumo.rowCount > 1) resumo.autoFilter = `A1:D${resumo.rowCount}`;
  wb.calcProperties.fullCalcOnLoad = true;
  return wb;
}