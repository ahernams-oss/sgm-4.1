import type {
  PmocPlano, PmocAtividade, PmocOrdemServico, PmocInconformidade,
  PmocQualidadeArPonto, PmocQualidadeArMedicao, PmocBibliotecaRotina,
} from "@/contexts/PmocContext";

import type { jsPDF } from "jspdf";
import { addHeader as addHeaderPadrao } from "./gerarRelatorioEstoque";
import { agruparPorTipoEquipamento, indicePeriodicidade, QUADRO_PERIODOS, segmentarPorGrupoManutencao } from "./quadroAtividadesPmoc";
import { exibirData, exibirPeriodo } from "./exibirData";
const getJsPDF = async () => (await import("jspdf")).jsPDF;
const getAutoTable = async () => (await import("jspdf-autotable")).default;

interface PmocReportData {
  planos: PmocPlano[];
  atividades: PmocAtividade[];
  ordensServico: PmocOrdemServico[];
  inconformidades: PmocInconformidade[];
  filtroCliente?: string;
  tipo: "geral" | "cliente" | "conformidade";
}

function header(doc: jsPDF, titulo: string, subtitulo: string) {
  const pw = doc.internal.pageSize.getWidth();
  doc.setFillColor(30, 58, 107);
  doc.rect(0, 0, pw, 36, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`${titulo} — Engenharia e Manutenção`, 14, 16);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(subtitulo, 14, 24);
  doc.setFontSize(9);
  doc.text(`Gerado em: ${new Date().toLocaleString("pt-BR")}`, pw - 14, 16, { align: "right" });
}

function footer(doc: jsPDF) {
  const pw = doc.internal.pageSize.getWidth();
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    const ph = doc.internal.pageSize.getHeight();
    doc.setDrawColor(200, 200, 200);
    doc.line(14, ph - 20, pw - 14, ph - 20);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.setFont("helvetica", "normal");
    doc.text("Relatório PMOC — Engenharia e Manutenção — SGM Lasant", 14, ph - 14);
    doc.text(`Página ${i} de ${pages}`, pw / 2, ph - 14, { align: "center" });
  }
}

async function tabelaResumo(doc: jsPDF, y: number, titulo: string, head: string[], body: string[][]) {
  const pw = doc.internal.pageSize.getWidth();
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 58, 107);
  doc.text(titulo, 14, y);
  y += 3;
  (await getAutoTable())(doc, {
    startY: y,
    head: [head],
    body,
    theme: "striped",
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });
  return (doc as any).lastAutoTable.finalY + 10;
}

export async function gerarPdfPmocGeral(data: PmocReportData): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  header(doc, "Relatório Geral PMOC", `Total: ${data.planos.length} planos | ${data.atividades.length} atividades | ${data.ordensServico.length} OS`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  // Resumo status planos
  const statusPlanos: Record<string, number> = {};
  data.planos.forEach(p => { statusPlanos[p.status] = (statusPlanos[p.status] || 0) + 1; });
  y = await tabelaResumo(doc, y, "Planos por Status", ["Status", "Quantidade"],
    Object.entries(statusPlanos).map(([s, c]) => [s, c.toString()]));

  // Resumo OS por status
  const statusOS: Record<string, number> = {};
  data.ordensServico.forEach(o => { statusOS[o.status] = (statusOS[o.status] || 0) + 1; });
  y = await tabelaResumo(doc, y, "Ordens de Serviço por Status", ["Status", "Quantidade"],
    Object.entries(statusOS).map(([s, c]) => [s, c.toString()]));

  // Atividades por tipo
  const tipoAtiv: Record<string, number> = {};
  data.atividades.forEach(a => { tipoAtiv[a.tipo] = (tipoAtiv[a.tipo] || 0) + 1; });
  y = await tabelaResumo(doc, y, "Atividades por Tipo", ["Tipo", "Quantidade"],
    Object.entries(tipoAtiv).map(([s, c]) => [s, c.toString()]));

  // Lista de planos
  const ph = doc.internal.pageSize.getHeight();
  if (y + 30 > ph - 30) { doc.addPage(); y = 20; }
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 58, 107);
  doc.text("Lista de Planos", 14, y);
  y += 3;
  (await getAutoTable())(doc, {
    startY: y,
    head: [["Título", "Cliente", "Vigência", "Status", "RT"]],
    body: data.planos.map(p => [
      p.titulo, p.clienteNome || "-",
      exibirPeriodo(p.vigenciaInicio, p.vigenciaFim),
      p.status, p.responsavelTecnicoNome || "-",
    ]),
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });

  footer(doc);
  return doc;
}

export async function gerarPdfPmocCliente(data: PmocReportData): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  const clienteNome = data.filtroCliente || "Todos";
  header(doc, "Relatório PMOC por Cliente", `Cliente: ${clienteNome}`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  const planosFiltrados = data.filtroCliente
    ? data.planos.filter(p => p.clienteNome === data.filtroCliente) : data.planos;
  const planosIds = new Set(planosFiltrados.map(p => p.id));
  const atividadesFiltradas = data.atividades.filter(a => planosIds.has(a.planoId));
  const osFiltradas = data.ordensServico.filter(o => planosIds.has(o.planoId));

  // KPIs
  const exec = atividadesFiltradas.filter(a => a.ultimaExecucao).length;
  const pct = atividadesFiltradas.length > 0 ? Math.round((exec / atividadesFiltradas.length) * 100) : 0;
  y = await tabelaResumo(doc, y, "Resumo", ["Indicador", "Valor"], [
    ["Planos", planosFiltrados.length.toString()],
    ["Atividades Programadas", atividadesFiltradas.length.toString()],
    ["Atividades Executadas", exec.toString()],
    ["% Execução", `${pct}%`],
    ["Ordens de Serviço", osFiltradas.length.toString()],
  ]);

  // OS detalhada
  if (osFiltradas.length > 0) {
    const ph = doc.internal.pageSize.getHeight();
    if (y + 30 > ph - 30) { doc.addPage(); y = 20; }
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 58, 107);
    doc.text("Ordens de Serviço", 14, y);
    y += 3;
    (await getAutoTable())(doc, {
      startY: y,
      head: [["Nº", "Equipamento", "Tipo", "Prioridade", "Status", "Abertura", "Conclusão"]],
      body: osFiltradas.map(o => [
        o.numero.toString(), o.equipamentoNome || "-", o.tipo, o.prioridade,
        o.status, exibirData(o.dataAbertura), exibirData(o.dataConclusao),
      ]),
      theme: "striped",
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      margin: { left: 14, right: 14 },
    });
  }

  footer(doc);
  return doc;
}

export async function gerarPdfPmocConformidade(data: PmocReportData): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  const totalAtiv = data.atividades.length;
  const exec = data.atividades.filter(a => a.ultimaExecucao).length;
  const pct = totalAtiv > 0 ? Math.round((exec / totalAtiv) * 100) : 0;
  header(doc, "Relatório de Conformidade PMOC", `Conformidade geral: ${pct}% | Inconformidades: ${data.inconformidades.length}`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  // Conformidade por plano
  const porPlano = data.planos.map(p => {
    const ativs = data.atividades.filter(a => a.planoId === p.id);
    const ex = ativs.filter(a => a.ultimaExecucao).length;
    return [p.titulo, p.clienteNome, ativs.length.toString(), ex.toString(),
      ativs.length > 0 ? `${Math.round((ex / ativs.length) * 100)}%` : "0%"];
  });
  y = await tabelaResumo(doc, y, "Conformidade por Plano",
    ["Plano", "Cliente", "Atividades", "Executadas", "% Conformidade"], porPlano);

  // Inconformidades
  if (data.inconformidades.length > 0) {
    const ph = doc.internal.pageSize.getHeight();
    if (y + 30 > ph - 30) { doc.addPage(); y = 20; }
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 58, 107);
    doc.text("Inconformidades", 14, y);
    y += 3;
    (await getAutoTable())(doc, {
      startY: y,
      head: [["Nº", "Equipamento", "Gravidade", "Responsável", "Status", "Prazo"]],
      body: data.inconformidades.map(i => [
        i.numero.toString(), i.equipamentoNome || "-", i.gravidade,
        i.responsavel || "-", i.status, exibirData(i.prazo),
      ]),
      theme: "striped",
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      margin: { left: 14, right: 14 },
    });
  }

  footer(doc);
  return doc;
}

export async function downloadPdfPmoc(data: PmocReportData) {
  let doc: jsPDF;
  let nome: string;
  const ts = new Date().toLocaleDateString("pt-BR").replace(/\//g, "-");
  if (data.tipo === "cliente") {
    doc = await gerarPdfPmocCliente(data);
    nome = `PMOC_Cliente_${(data.filtroCliente || "todos").replace(/\s+/g, "_")}_${ts}.pdf`;
  } else if (data.tipo === "conformidade") {
    doc = await gerarPdfPmocConformidade(data);
    nome = `PMOC_Conformidade_${ts}.pdf`;
  } else {
    doc = await gerarPdfPmocGeral(data);
    nome = `PMOC_Relatorio_Geral_${ts}.pdf`;
  }
  doc.save(nome);
}

// ====================== Relatório de Planos ======================
export async function gerarPdfPmocPlanos(planos: PmocPlano[], atividades: PmocAtividade[], filtroCliente?: string): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  const lista = filtroCliente ? planos.filter(p => p.clienteNome === filtroCliente) : planos;
  header(doc, "Relatório de Planos PMOC", `${lista.length} plano(s)${filtroCliente ? ` — Cliente: ${filtroCliente}` : ""}`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  (await getAutoTable())(doc, {
    startY: y,
    head: [["Título", "Cliente", "Unidade", "Vigência", "Rev.", "Status", "RT", "Atividades"]],
    body: lista.map(p => [
      p.titulo, p.clienteNome || "-", p.unidade || "-",
      exibirPeriodo(p.vigenciaInicio, p.vigenciaFim),
      p.revisao.toString(), p.status, p.responsavelTecnicoNome || "-",
      atividades.filter(a => a.planoId === p.id).length.toString(),
    ]),
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });

  footer(doc);
  return doc;
}

// ====================== Quadro de Atividades por Tipo de Equipamento ======================
export async function downloadPdfPmocQuadroAtividades(plano: PmocPlano, atividades: PmocAtividade[], biblioteca: PmocBibliotecaRotina[] = [], nomesGrupo: Map<string, string> = new Map()) {
  const doc = new (await getJsPDF())({ compress: true });
  const autoTable = await getAutoTable();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  // Área reservada em todas as páginas ao cabeçalho padrão e à faixa do tipo.
  const TOPO = 60;
  const grupos = agruparPorTipoEquipamento(atividades.filter(a => a.planoId === plano.id), biblioteca);
  const titulo = `Atividades (${QUADRO_PERIODOS.map(p => p.toUpperCase()).join("/")})`;
  const tipoDaPagina: string[] = [];
  const marcar = (tipo: string, de: number) => { for (let p = de; p <= doc.getNumberOfPages(); p++) tipoDaPagina[p] = tipo; };

  if (!grupos.length) {
    autoTable(doc, {
      startY: TOPO, body: [["Nenhuma atividade vinculada a este plano"]], theme: "grid",
      styles: { fontSize: 8, cellPadding: 1.8 }, margin: { left: 14, right: 14 },
    });
  }
  grupos.forEach((g, n) => {
    // Cada tipo de equipamento começa em uma página própria.
    if (n > 0) doc.addPage();
    const inicio = doc.getNumberOfPages();
    autoTable(doc, {
      startY: TOPO,
      head: [[titulo, "S", "Q", "M", "B", "T", "SM", "A"]],
      body: (() => {
        const linha = (a: PmocAtividade) => {
          const i = indicePeriodicidade(a.periodicidade);
          return [a.descricao || "-", ...QUADRO_PERIODOS.map((_, k) => (k === i ? "X" : ""))];
        };
        const segmentos = segmentarPorGrupoManutencao(g.atividades, biblioteca, nomesGrupo);
        if (!segmentos.length) return g.atividades.map(linha);
        // Dentro do tipo, uma faixa abre cada grupo de manutenção.
        return segmentos.flatMap(s => [
          [{ content: `Grupo de manutenção: ${s.grupo} — ${s.atividades.length} atividade(s)`, colSpan: 8, styles: { fillColor: [232, 237, 246], textColor: [30, 58, 107], fontStyle: "bold", halign: "left" } }],
          ...s.atividades.map(linha),
        ]) as any[];
      })(),
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 1.8, lineColor: [120, 120, 120], lineWidth: 0.2, textColor: [20, 20, 20] },
      headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
      columnStyles: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(c => [c, { cellWidth: 8, halign: "center", fontStyle: "bold" }])),
      margin: { left: 14, right: 14, top: TOPO, bottom: 26 },
    });
    let y = (doc as any).lastAutoTable.finalY + 6;
    const semPer = g.atividades.filter(a => indicePeriodicidade(a.periodicidade) < 0).length;
    if (y + (semPer ? 5 : 0) > ph - 24) { doc.addPage(); y = TOPO; }
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(90, 90, 90);
    doc.text("Legenda: S = Semanal · Q = Quinzenal · M = Mensal · B = Bimestral · T = Trimestral · SM = Semestral · A = Anual", 14, y);
    if (semPer) doc.text(`${semPer} atividade(s) com periodicidade fora do quadro aparecem ao final, sem marcação.`, 14, y + 5);
    marcar(`${g.tipo} — ${g.atividades.length} atividade(s)`, inicio);
  });

  const dados = [
    `Plano: ${plano.titulo}${plano.clienteNome ? ` — ${plano.clienteNome}` : ""}`,
    `Vigência: ${exibirPeriodo(plano.vigenciaInicio, plano.vigenciaFim)}   |   RT: ${plano.responsavelTecnicoNome || "-"}`,
  ].join("\n");
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    await addHeaderPadrao(doc, { title: "Quadro de Atividades PMOC", subtitle: "Engenharia e Manutenção", filters: dados });
    const tipo = tipoDaPagina[p];
    if (!tipo) continue;
    doc.setFillColor(232, 237, 246);
    doc.rect(14, 49, pw - 28, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 107);
    doc.text(doc.splitTextToSize(`Tipo de equipamento: ${tipo}`, pw - 34)[0] as string, 17, 54.5);
  }
  footer(doc);
  doc.save(`PMOC_Quadro_Atividades_${plano.titulo.replace(/\s+/g, "_")}.pdf`);
}


// ====================== Relatório de OS ======================
export async function gerarPdfPmocOS(ordensServico: PmocOrdemServico[], detalhado = true): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  header(doc, "Relatório de Ordens de Serviço PMOC", `${ordensServico.length} OS`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  // Tabela resumo
  (await getAutoTable())(doc, {
    startY: y,
    head: [["Nº", "Equipamento", "Tipo", "Prioridade", "Status", "Abertura", "Prazo", "Conclusão", "Técnico"]],
    body: ordensServico.map(o => [
      o.numero.toString(), o.equipamentoNome || "-", o.tipo, o.prioridade,
      o.status, exibirData(o.dataAbertura), exibirData(o.dataPrazo),
      exibirData(o.dataConclusao), o.tecnicoResponsavel || "-",
    ]),
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });

  if (detalhado) {
    for (const o of ordensServico) {
      doc.addPage();
      header(doc, `OS Nº ${o.numero}`, `${o.equipamentoNome || "-"} | ${o.status}`);
      doc.setTextColor(30, 30, 30);
      let yy = 46;

      (await getAutoTable())(doc, {
        startY: yy,
        head: [["Campo", "Valor"]],
        body: [
          ["Equipamento", o.equipamentoNome || "-"],
          ["Origem", o.origem], ["Unidade", o.unidade || "-"],
          ["Local", o.localDescricao || "-"], ["Tipo", o.tipo],
          ["Prioridade", o.prioridade], ["Status", o.status],
          ["Abertura", exibirData(o.dataAbertura)], ["Prazo", exibirData(o.dataPrazo)],
          ["Início Execução", exibirData(o.dataInicioExecucao)],
          ["Conclusão", exibirData(o.dataConclusao)],
          ["Técnico Responsável", o.tecnicoResponsavel || "-"],
          ["Equipe", o.equipe || "-"],
          ["Aprovado por", o.aprovadoPor || "-"],
          ["Data Aprovação", exibirData(o.dataAprovacao)],
        ],
        theme: "striped",
        styles: { fontSize: 9, cellPadding: 2.5 },
        headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
        margin: { left: 14, right: 14 },
      });
      yy = (doc as any).lastAutoTable.finalY + 6;

      if (o.descricao) {
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.text("Descrição:", 14, yy); yy += 5;
        doc.setFont("helvetica", "normal");
        const linhas = doc.splitTextToSize(o.descricao, 180);
        doc.text(linhas, 14, yy); yy += linhas.length * 5 + 4;
      }

      if (o.materiaisUtilizados?.length) {
        (await getAutoTable())(doc, {
          startY: yy,
          head: [["Material Utilizado", "Qtd", "Unidade"]],
          body: o.materiaisUtilizados.map((m: any) => [m.descricao || m.nome || "-", (m.quantidade ?? "-").toString(), m.unidade || "-"]),
          theme: "grid", styles: { fontSize: 8, cellPadding: 2 },
          headStyles: { fillColor: [80, 80, 80], textColor: [255, 255, 255] },
          margin: { left: 14, right: 14 },
        });
        yy = (doc as any).lastAutoTable.finalY + 6;
      }

      if (o.checklistResultado?.length) {
        (await getAutoTable())(doc, {
          startY: yy,
          head: [["Item Checklist", "Resultado", "Observação"]],
          body: o.checklistResultado.map((c: any) => [c.item || c.descricao || "-", c.resultado || c.status || "-", c.observacao || "-"]),
          theme: "grid", styles: { fontSize: 8, cellPadding: 2 },
          headStyles: { fillColor: [80, 80, 80], textColor: [255, 255, 255] },
          margin: { left: 14, right: 14 },
        });
        yy = (doc as any).lastAutoTable.finalY + 6;
      }

      if (o.observacoes) {
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.text("Observações:", 14, yy); yy += 5;
        doc.setFont("helvetica", "normal");
        const linhas = doc.splitTextToSize(o.observacoes, 180);
        doc.text(linhas, 14, yy);
      }
    }
  }

  footer(doc);
  return doc;
}

// ====================== Relatório de Qualidade do Ar ======================
export async function gerarPdfPmocQualidadeAr(pontos: PmocQualidadeArPonto[], medicoes: PmocQualidadeArMedicao[]): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  const naoConf = medicoes.filter(m => !m.conforme).length;
  header(doc, "Relatório de Qualidade do Ar (QAI)", `${pontos.length} ponto(s) | ${medicoes.length} medição(ões) | ${naoConf} não conforme(s)`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  y = await tabelaResumo(doc, y, "Pontos de Monitoramento",
    ["Descrição", "Ambiente", "Tipo", "Periodicidade", "Status"],
    pontos.map(p => [p.descricao, p.ambiente || "-", p.tipoAmbiente || "-", p.periodicidadeColeta, p.status])
  );

  const ph = doc.internal.pageSize.getHeight();
  if (y + 30 > ph - 30) { doc.addPage(); y = 20; }
  doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 58, 107);
  doc.text("Medições", 14, y); y += 3;
  (await getAutoTable())(doc, {
    startY: y,
    head: [["Data", "Hora", "Ponto", "Temp.", "Umid.", "CO₂", "Renov.", "Pressão", "Conforme", "Resp."]],
    body: medicoes.map(m => [
      exibirData(m.dataMedicao), m.horaMedicao || "-", m.pontoDescricao || "-",
      m.temperatura?.toString() ?? "-", m.umidade?.toString() ?? "-",
      m.co2?.toString() ?? "-", m.renovacaoAr?.toString() ?? "-",
      m.pressaoDiferencial?.toString() ?? "-",
      m.conforme ? "Sim" : "NÃO", m.responsavel || "-",
    ]),
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    didParseCell: (d) => {
      if (d.section === "body" && d.column.index === 8 && d.cell.raw === "NÃO") {
        d.cell.styles.textColor = [200, 30, 30]; d.cell.styles.fontStyle = "bold";
      }
    },
    margin: { left: 14, right: 14 },
  });

  footer(doc);
  return doc;
}

// ====================== Relatório de Inconformidades ======================
export async function gerarPdfPmocInconformidades(inconformidades: PmocInconformidade[]): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  const abertas = inconformidades.filter(i => i.status !== "Encerrada" && i.status !== "Resolvida").length;
  header(doc, "Relatório de Inconformidades PMOC", `${inconformidades.length} registro(s) | ${abertas} aberta(s)`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  // Por gravidade
  const porGrav: Record<string, number> = {};
  inconformidades.forEach(i => { porGrav[i.gravidade] = (porGrav[i.gravidade] || 0) + 1; });
  y = await tabelaResumo(doc, y, "Por Gravidade", ["Gravidade", "Qtd"],
    Object.entries(porGrav).map(([g, c]) => [g, c.toString()]));

  (await getAutoTable())(doc, {
    startY: y,
    head: [["Nº", "Equipamento", "Ambiente", "Descrição", "Gravidade", "Resp.", "Prazo", "Status", "Reinc."]],
    body: inconformidades.map(i => [
      i.numero.toString(), i.equipamentoNome || "-", i.ambiente || "-",
      i.descricao || "-", i.gravidade, i.responsavel || "-",
      exibirData(i.prazo), i.status, i.reincidencia.toString(),
    ]),
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });

  footer(doc);
  return doc;
}

// ====================== Relatório de Biblioteca ======================
export async function gerarPdfPmocBiblioteca(biblioteca: PmocBibliotecaRotina[]): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  header(doc, "Biblioteca de Rotinas PMOC", `${biblioteca.length} rotina(s) cadastrada(s)`);
  doc.setTextColor(30, 30, 30);
  let y = 46;

  (await getAutoTable())(doc, {
    startY: y,
    head: [["Título", "Tipo Equipamento", "Tipo Atividade", "Periodicidade", "Duração", "Versão", "Ativa"]],
    body: biblioteca.map(b => [
      b.titulo, b.tipoEquipamento || "-", b.tipoAtividade,
      b.periodicidadeSugerida, b.duracaoEstimada || "-",
      b.versao.toString(), b.ativa ? "Sim" : "Não",
    ]),
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 107], textColor: [255, 255, 255], fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });

  // Detalhar checklist por rotina
  for (const b of biblioteca) {
    if (!b.checklistItens?.length) continue;
    doc.addPage();
    header(doc, `Rotina: ${b.titulo}`, `${b.tipoEquipamento || "-"} | ${b.tipoAtividade} | v${b.versao}`);
    doc.setTextColor(30, 30, 30);
    (await getAutoTable())(doc, {
      startY: 46,
      head: [["#", "Item de Checklist"]],
      body: b.checklistItens.map((c: any, idx: number) => [
        (idx + 1).toString(),
        typeof c === "string" ? c : (c.item || c.descricao || JSON.stringify(c)),
      ]),
      theme: "grid", styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [80, 80, 80], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 },
    });
  }

  footer(doc);
  return doc;
}

// ====================== Descrição das Rotinas ======================
export const SEM_DESCRICAO_ROTINA = "Sem descrição cadastrada.";
/** Linhas do relatório: uma faixa com o título e os dados da rotina, seguida da descrição completa. */
export function linhasDescricaoRotinas(biblioteca: Pick<PmocBibliotecaRotina, "titulo" | "tipoEquipamento" | "tipoAtividade" | "periodicidadeSugerida" | "duracaoEstimada" | "descricao">[]) {
  return biblioteca.map(b => ({
    titulo: b.titulo,
    dados: [b.tipoEquipamento, b.tipoAtividade, b.periodicidadeSugerida, b.duracaoEstimada ? `Duração: ${b.duracaoEstimada}` : ""].filter(Boolean).join("  |  "),
    descricao: (b.descricao ?? "").trim() || SEM_DESCRICAO_ROTINA,
  }));
}

export async function gerarPdfPmocDescricaoRotinas(biblioteca: PmocBibliotecaRotina[]): Promise<jsPDF> {
  const doc = new (await getJsPDF())({ compress: true });
  const body: any[] = [];
  for (const l of linhasDescricaoRotinas(biblioteca)) {
    body.push([{ content: l.dados ? `${l.titulo}\n${l.dados}` : l.titulo, styles: { fillColor: [226, 232, 242], textColor: [30, 58, 107], fontStyle: "bold" } }]);
    body.push([{ content: l.descricao, styles: l.descricao === SEM_DESCRICAO_ROTINA ? { textColor: [130, 130, 130], fontStyle: "italic" } : {} }]);
  }
  (await getAutoTable())(doc, {
    startY: 46,
    body,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak", textColor: [30, 30, 30] },
    margin: { left: 14, right: 14, top: 46, bottom: 26 },
    rowPageBreak: "auto",
    didDrawPage: () => header(doc, "Descrição das Rotinas PMOC", `${biblioteca.length} rotina(s)`),
  });
  footer(doc);
  return doc;
}

// ====================== Helpers de download ======================
const ts = () => new Date().toLocaleDateString("pt-BR").replace(/\//g, "-");
export const downloadPdfPmocPlanos = async (planos: PmocPlano[], atividades: PmocAtividade[], filtroCliente?: string) =>
  (await gerarPdfPmocPlanos(planos, atividades, filtroCliente)).save(`PMOC_Planos_${ts()}.pdf`);
export const downloadPdfPmocOS = async (os: PmocOrdemServico[], detalhado = true) =>
  (await gerarPdfPmocOS(os, detalhado)).save(`PMOC_OS_${ts()}.pdf`);
export const downloadPdfPmocQualidadeAr = async (pontos: PmocQualidadeArPonto[], medicoes: PmocQualidadeArMedicao[]) =>
  (await gerarPdfPmocQualidadeAr(pontos, medicoes)).save(`PMOC_QualidadeAr_${ts()}.pdf`);
export const downloadPdfPmocInconformidades = async (inc: PmocInconformidade[]) =>
  (await gerarPdfPmocInconformidades(inc)).save(`PMOC_Inconformidades_${ts()}.pdf`);
export const downloadPdfPmocBiblioteca = async (bib: PmocBibliotecaRotina[]) =>
  (await gerarPdfPmocBiblioteca(bib)).save(`PMOC_Biblioteca_${ts()}.pdf`);
export const downloadPdfPmocDescricaoRotinas = async (bib: PmocBibliotecaRotina[]) =>
  (await gerarPdfPmocDescricaoRotinas(bib)).save(`PMOC_Descricao_Rotinas_${ts()}.pdf`);
