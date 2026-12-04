import type { PlanoManutencao } from "@/contexts/PlanosManutencaoContext";
import { resumirDashboardPlm, situacaoAtividadePlm } from "./dashboardPlm";
import { exibirDataPlm } from "./plmSmart";

export type DashboardPlmExport = {
  planos: PlanoManutencao[];
  resumo: ReturnType<typeof resumirDashboardPlm>;
  hoje: string;
  filtros: string[];
};
type Valor = string | number;
type Secao = { nome: string; colunas: string[]; linhas: Valor[][] };

export function secoesDashboardPlm(d: DashboardPlmExport): Secao[] {
  const planos = new Map(d.planos.map(p => [p.id, p]));
  const atividades = new Map(d.resumo.atividades.map(a => [a.id, a]));
  return [
    { nome: "Indicadores", colunas: ["Indicador", "Valor", "Referência"], linhas: [
      ["Planos", d.planos.length, "Planos selecionados"], ["Planos ativos", d.resumo.ativos, "Situação atual"],
      ["Atividades", d.resumo.atividades.length, "Planos selecionados"], ["Atrasadas", d.resumo.atrasadas.length, "Situação atual"],
      ["Próximas em 7 dias", d.resumo.proximas.length, "Inclui hoje"], ["Execuções", d.resumo.execucoes.length, "Período selecionado"],
      ["Conformidade média", d.resumo.conformidade === null ? "—" : `${d.resumo.conformidade.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`, "Execuções no período"],
    ] },
    { nome: "Planos", colunas: ["Plano", "Cliente", "Contrato", "Status", "RT", "Vigência início", "Vigência fim", "Atividades", "Atrasadas", "Próximas 7 dias", "Execuções", "Última no período"], linhas: d.resumo.porPlano.map(r => [r.plano.titulo, r.plano.cliente_nome, r.plano.contrato || "—", r.plano.status, r.plano.responsavel_tecnico_nome || "—", exibirDataPlm(r.plano.vigencia_inicio), exibirDataPlm(r.plano.vigencia_fim), r.atividades, r.atrasadas, r.proximas, r.execucoes, exibirDataPlm(r.ultima)]) },
    { nome: "Atividades", colunas: ["Plano", "Cliente", "Atividade", "Equipamento", "Tipo", "Periodicidade", "Prioridade", "Responsável", "Última execução", "Próxima execução", "Situação"], linhas: d.resumo.atividades.map(a => [planos.get(a.plano_id)?.titulo || "—", planos.get(a.plano_id)?.cliente_nome || "—", a.descricao, a.equipamento_nome || "—", a.tipo || "—", a.periodicidade || "—", a.prioridade || "—", a.responsavel || "—", exibirDataPlm(a.ultima_execucao), exibirDataPlm(a.proxima_execucao), situacaoAtividadePlm(a, d.hoje)]) },
    { nome: "Execuções", colunas: ["Plano", "Cliente", "Data", "Atividade", "Responsável", "Conformidade (%)", "O.S.", "Observações"], linhas: [...d.resumo.execucoes].sort((a, b) => b.data_execucao.localeCompare(a.data_execucao)).map(e => [planos.get(e.plano_id)?.titulo || "—", planos.get(e.plano_id)?.cliente_nome || "—", exibirDataPlm(e.data_execucao), atividades.get(e.atividade_id)?.descricao || "Atividade não disponível", e.responsavel || "—", typeof e.percentual_conformidade === "number" ? e.percentual_conformidade : "—", e.os_numero || "—", e.observacoes || "—"]) },
    { nome: "Situação das atividades", colunas: ["Situação", "Quantidade"], linhas: d.resumo.situacoes.map(s => [s.nome, s.quantidade]) },
    { nome: "Execuções por mês", colunas: ["Mês", "Quantidade"], linhas: d.resumo.meses.map(m => [m.mes, m.quantidade]) },
  ];
}

function corToken(token: string): [number, number, number] {
  const el = document.createElement("span");
  el.style.color = `hsl(var(--${token}))`;
  document.body.appendChild(el);
  const color = getComputedStyle(el).color;
  el.remove();
  const canvas = document.createElement("canvas"); canvas.width = 1; canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível obter as cores do relatório.");
  ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);
  const rgb = ctx.getImageData(0, 0, 1, 1).data;
  return [rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0];
}

export async function gerarPdfDashboardPlm(d: DashboardPlmExport): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", format: "a4", compress: true });
  const primary = corToken("primary"), foreground = corToken("foreground"), muted = corToken("muted"), onPrimary = corToken("primary-foreground");
  const header = (titulo: string) => {
    doc.setFillColor(...primary); doc.rect(0, 0, 297, 25, "F");
    doc.setTextColor(...onPrimary); doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text("SGM LASANT — Dashboard PLM", 12, 11);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(titulo, 12, 20);
    doc.setTextColor(...foreground); doc.setFontSize(8);
    let y = 32;
    for (const filtro of d.filtros) { const lines = doc.splitTextToSize(filtro, 273); doc.text(lines, 12, y); y += lines.length * 4; }
    doc.text(`Gerado em: ${new Date().toLocaleString("pt-BR")}`, 12, y);
    return y + 7;
  };
  const secoes = secoesDashboardPlm(d);
  for (const [i, s] of secoes.entries()) {
    if (i > 0) doc.addPage();
    autoTable(doc, {
      startY: header(s.nome), margin: { left: 12, right: 12, bottom: 16, top: 14 },
      head: [s.colunas], body: s.linhas.length ? s.linhas : [["Nenhum registro"]],
      styles: { font: "helvetica", fontSize: s.colunas.length > 8 ? 7 : 9, cellPadding: 2, overflow: "linebreak", textColor: foreground },
      headStyles: { fillColor: primary, textColor: onPrimary, fontStyle: "bold" }, alternateRowStyles: { fillColor: muted },
      rowPageBreak: "avoid",
    });
  }
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) { doc.setPage(i); doc.setTextColor(...foreground); doc.setFontSize(8); doc.text("SGM Lasant • Planos e manutenções", 12, 202); doc.text(`Página ${i} de ${total}`, 285, 202, { align: "right" }); }
  return doc.output("blob");
}

export async function gerarExcelDashboardPlm(d: DashboardPlmExport): Promise<Blob> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook(); wb.creator = "SGM Lasant"; wb.created = new Date(); wb.calcProperties.fullCalcOnLoad = true;
  const hex = (token: string) => `FF${corToken(token).map(v => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  const primary = hex("primary"), onPrimary = hex("primary-foreground");
  const secoes = secoesDashboardPlm(d);
  for (const s of secoes) {
    const ws = wb.addWorksheet(s.nome, { views: [{ state: "frozen", ySplit: 5 }] });
    ws.addRow([`SGM LASANT — Dashboard PLM — ${s.nome}`]); ws.mergeCells(1, 1, 1, s.colunas.length);
    ws.addRow([d.filtros.join(" | ")]); ws.mergeCells(2, 1, 2, s.colunas.length);
    ws.addRow([`Fonte: Dashboard PLM / SGM Lasant. Gerado em ${new Date().toLocaleString("pt-BR")}. Posição das atividades: ${exibirDataPlm(d.hoje)}.`]); ws.mergeCells(3, 1, 3, s.colunas.length);
    ws.addRow([]); ws.addRow(s.colunas);
    s.linhas.forEach(r => ws.addRow(r));
    ws.columns.forEach((c, index) => { c.width = index === 0 ? 45 : s.colunas[index]?.includes("Observações") || s.colunas[index]?.includes("Atividade") ? 45 : 24; });
    ws.eachRow(row => { row.eachCell(c => { c.font = { name: "Arial", size: 10 }; c.alignment = { vertical: "top", wrapText: true }; }); });
    ws.getRow(1).height = 28; ws.getRow(2).height = 60; ws.getRow(3).height = 32;
    for (const n of [1, 5]) ws.getRow(n).eachCell(c => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: primary } }; c.font = { name: "Arial", bold: true, color: { argb: onPrimary }, size: n === 1 ? 13 : 10 }; });
    ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: Math.max(5, ws.rowCount), column: s.colunas.length } };
  }
  const planoWs = wb.getWorksheet("Planos"), atividadeWs = wb.getWorksheet("Atividades"), execWs = wb.getWorksheet("Execuções"), indWs = wb.getWorksheet("Indicadores");
  if (!planoWs || !atividadeWs || !execWs || !indWs) throw new Error("Não foi possível preparar as abas do relatório.");
  // IDs evitam associar planos homônimos em fórmulas e ficam ocultos nas abas de origem.
  const atividadesFim = Math.max(6, atividadeWs.rowCount), execFim = Math.max(6, execWs.rowCount), planosFim = Math.max(6, planoWs.rowCount);
  atividadeWs.getCell("L5").value = "ID do plano"; atividadeWs.getColumn(12).hidden = true;
  atividadeWs.getCell("M5").value = "Próxima em 7 dias"; atividadeWs.getColumn(13).hidden = true;
  const proximasIds = new Set(d.resumo.proximas.map(a => a.id));
  d.resumo.atividades.forEach((a, i) => { atividadeWs.getCell(i + 6, 12).value = a.plano_id; atividadeWs.getCell(i + 6, 13).value = proximasIds.has(a.id) ? 1 : 0; });
  execWs.getCell("I5").value = "ID do plano"; execWs.getColumn(9).hidden = true;
  execWs.getCell("J5").value = "Mês"; execWs.getColumn(10).hidden = true;
  [...d.resumo.execucoes].sort((a, b) => b.data_execucao.localeCompare(a.data_execucao)).forEach((e, i) => { execWs.getCell(i + 6, 9).value = e.plano_id; execWs.getCell(i + 6, 10).value = `${e.data_execucao.slice(5, 7)}/${e.data_execucao.slice(0, 4)}`; execWs.getCell(i + 6, 6).numFmt = '0.0"%"'; });
  planoWs.getCell("M5").value = "ID do plano"; planoWs.getColumn(13).hidden = true;
  d.resumo.porPlano.forEach((r, i) => {
    const row = i + 6; planoWs.getCell(row, 13).value = r.plano.id;
    for (const [col, formula, result] of [
      [8, `COUNTIF('Atividades'!L6:L${atividadesFim},M${row})`, r.atividades],
      [9, `COUNTIFS('Atividades'!L6:L${atividadesFim},M${row},'Atividades'!K6:K${atividadesFim},"Atrasada")`, r.atrasadas],
      [10, `SUMIF('Atividades'!L6:L${atividadesFim},M${row},'Atividades'!M6:M${atividadesFim})`, r.proximas],
      [11, `COUNTIF('Execuções'!I6:I${execFim},M${row})`, r.execucoes],
    ] as const) planoWs.getCell(row, col).value = { formula, result };
  });
  const formulas = [
    [`COUNTA('Planos'!M6:M${planosFim})`, d.planos.length], [`COUNTIF('Planos'!D6:D${planosFim},"Ativo")`, d.resumo.ativos],
    [`COUNTA('Atividades'!L6:L${atividadesFim})`, d.resumo.atividades.length], [`COUNTIF('Atividades'!K6:K${atividadesFim},"Atrasada")`, d.resumo.atrasadas.length],
    [`SUM('Atividades'!M6:M${atividadesFim})`, d.resumo.proximas.length], [`COUNTA('Execuções'!I6:I${execFim})`, d.resumo.execucoes.length],
    [`IFERROR(AVERAGE('Execuções'!F6:F${execFim})/100,"")`, d.resumo.conformidade === null ? "" : d.resumo.conformidade / 100],
  ] as const;
  formulas.forEach(([formula, result], i) => { indWs.getCell(i + 6, 2).value = { formula, result }; }); indWs.getCell("B12").numFmt = "0.0%";
  const situacaoWs = wb.getWorksheet("Situação das atividades"), mesesWs = wb.getWorksheet("Execuções por mês");
  d.resumo.situacoes.forEach((s, i) => { if (situacaoWs) situacaoWs.getCell(i + 6, 2).value = { formula: `COUNTIF('Atividades'!K6:K${atividadesFim},A${i + 6})`, result: s.quantidade }; });
  d.resumo.meses.forEach((m, i) => { if (mesesWs) mesesWs.getCell(i + 6, 2).value = { formula: `COUNTIF('Execuções'!J6:J${execFim},A${i + 6})`, result: m.quantidade }; });
  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function baixarDashboardPlm(blob: Blob, nome: string): Promise<void> {
  const file = new File([blob], nome, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nome }); return; } catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = nome; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}