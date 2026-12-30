import QRCode from "qrcode";
import { OrdemServico, MaterialOS } from "@/contexts/OrdensServicoContext";
import { Empresa } from "@/contexts/EmpresaContext";
import { Cliente } from "@/contexts/ClientesContext";
import type { OsAssinatura } from "@/contexts/OsAssinaturasContext";
import { formatNumeroAno } from "@/lib/formatNumero";
import { supabase } from "@/integrations/supabase/client";
import { renderOrdemServicoEducacao } from "@/lib/gerarPdfOrdemServicoEducacao";
import { primeiroBdiInformado } from "@/lib/bdisContrato";
import { parcelasImpressasBdi, somaImpressa, totalGruposComBdiGeral } from "@/lib/valorTotalOs";
import { opcoesLayoutOs, ROTULO_BDI_PADRAO, ROTULO_TOTAL_GERAL_PADRAO, secoesImpressasOs, TITULOS_QUADROS_PADRAO, type TitulosQuadrosOs } from "@/lib/layoutModeloOs";

import type { jsPDF } from "jspdf";
const getJsPDF = async () => (await import("jspdf")).jsPDF;
const getAutoTable = async () => (await import("jspdf-autotable")).default;

async function resolverModeloNome(cliente?: Cliente): Promise<string> {
  const id = (cliente as any)?.modeloOsId;
  if (!id) return "";
  try {
    const { data } = await (supabase as any).from("os_modelos").select("nome").eq("id", id).maybeSingle();
    return data?.nome || "";
  } catch { return ""; }
}

export { MODELO_FIOCRUZ } from "@/lib/layoutModeloOs";

const DARK = [60, 60, 60] as const;
const BORDER: [number, number, number] = [60, 60, 60];

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const r = await fetch(url);
    const b = await r.blob();
    return await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onloadend = () => resolve(fr.result as string);
      fr.readAsDataURL(b);
    });
  } catch {
    return null;
  }
}

const fmtBRL = (n: number) =>
  `R$ ${(Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDateTime = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
};

const fmtDate = (s?: string) => {
  if (!s) return "";
  if (s.includes("/")) return s;
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString("pt-BR");
};

export interface RenderOSOptions {
  os: OrdemServico;
  empresa?: Empresa;
  cliente?: Cliente;
  assinaturas?: OsAssinatura[];
  numeroIdentificador?: string;
  aprovacaoTexto?: string;
  emBranco?: boolean;
  /** Layout Modelo_FioCruz: sem bloco de fiscalização/dados finais e com seção de Serviços Eventuais. */
  fiocruz?: boolean;
  /** Não imprime "Materiais de Estoque" nem "Serviços Eventuais" quando não há lançamentos (Modelo_JardimBotanico). */
  ocultarSecoesVazias?: boolean;
  /** Texto da linha de BDI nos três quadros de valores; padrão "BDI (Benefícios e Despesas Indiretas)". */
  rotuloBdi?: string;
  /** Textos das linhas de total do quadro de itens da tabela; sem eles, vale o texto do layout. */
  rotulosTabela?: { totalItens: string; totalComBdi: string };
  /** Texto da linha de total final; padrão "TOTAL GERAL". */
  rotuloTotalGeral?: string;
  /** Títulos dos quadros de valores; padrão "Materiais de Estoque" e "Serviços Eventuais", sem título no quadro da tabela. */
  titulosQuadros?: TitulosQuadrosOs;
  /** Texto da barra final com a soma dos grupos mais o "BDI Geral" do contrato; sem ele, a barra não é impressa. */
  rotuloBarraBdiGeral?: string | undefined;
}

async function gerarQRCodeDataUrl(text: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(text, { margin: 1, width: 200 });
  } catch {
    return null;
  }
}

async function renderAssinaturas(doc: jsPDF, assinaturas: OsAssinatura[], y: number, ml: number, mr: number, cw: number): Promise<number> {
  if (!assinaturas || assinaturas.length === 0) return y;

  const labelPapel = (p: string) => p === "fiscal" ? "Fiscal do Contrato" : "Solicitante";

  // Cabeçalho
  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], fontStyle: "bold", halign: "center", fillColor: [240, 240, 240] },
    body: [[{ content: "ASSINATURAS ELETRÔNICAS" }]],
    columnStyles: { 0: { cellWidth: cw } },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY;

  const blockWidth = cw / 2;
  for (const a of assinaturas) {
    const verifyUrl = `${window.location.origin}/verificar-assinatura/${a.codigo_verificador}`;
    const qrDataUrl = await gerarQRCodeDataUrl(verifyUrl);

    const startY = y;
    const blockHeight = 24;
    const qrSize = 10;
    const qrX = ml + blockWidth - qrSize - 1.5;
    const qrY = startY + 1.5;

    // Caixa
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.3);
    doc.rect(ml, startY, blockWidth, blockHeight);

    // QR Code
    if (qrDataUrl) {
      try { doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize); } catch { /* ignore */ }
    }

    // Texto da assinatura
    const textX = ml + 2.5;
    let textY = startY + 3.8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(30, 30, 30);
    doc.text(`${labelPapel(a.papel)} — Assinado Eletronicamente`, textX, textY);

    textY += 3;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.7);
    doc.text(`Signatário: ${a.signatario_nome}`, textX, textY);
    if (a.signatario_cargo) {
      textY += 2.6;
      doc.text(`Cargo: ${a.signatario_cargo}`, textX, textY);
    }
    if (a.signatario_matricula) {
      textY += 2.6;
      doc.text(`Matrícula: ${a.signatario_matricula}`, textX, textY);
    }
    textY += 2.6;
    doc.text(`Data/Hora: ${fmtDateTime(a.signed_at)}`, textX, textY);
    textY += 2.6;
    doc.text(`IP: ${a.ip_origem || "-"}`, textX, textY);
    textY += 2.6;
    doc.setFontSize(5);
    doc.text(`Código: ${a.codigo_verificador}`, textX, textY);
    textY += 2.3;
    doc.setTextColor(80, 80, 80);
    const baseLegal = "LEI Nº 14.063, DE 23 DE SETEMBRO DE 2020";
    const splitLegal = doc.splitTextToSize(baseLegal, blockWidth - qrSize - 6);
    doc.text(splitLegal, textX, textY);

    doc.setTextColor(30, 30, 30);
    y = startY + blockHeight + 1.5;
  }

  return y;
}

export async function renderOS(doc: jsPDF, { os, empresa, cliente, assinaturas, numeroIdentificador, aprovacaoTexto, emBranco = false, fiocruz = false, ocultarSecoesVazias = false, rotuloBdi = ROTULO_BDI_PADRAO, rotulosTabela, rotuloTotalGeral = ROTULO_TOTAL_GERAL_PADRAO, titulosQuadros = TITULOS_QUADROS_PADRAO, rotuloBarraBdiGeral }: RenderOSOptions) {
  const secoes = secoesImpressasOs({
    ocultarSecoesVazias, emBranco, fiocruz,
    itensEstoque: (os.materiaisEstoque || []).length, itensEventuais: (os.servicosEventuais || []).length,
  });
  const vazio = emBranco ? "" : "-";
  const valor = (n: number) => emBranco ? "" : fmtBRL(n);
  const pw = doc.internal.pageSize.getWidth();
  const ml = 12, mr = 12;
  const cw = pw - ml - mr;
  let y = 12;

  // ===== HEADER =====
  // Logo cliente (esquerda)
  const clienteLogoUrl = (cliente as any)?.logoUrl;
  if (clienteLogoUrl) {
    const data = await loadImageAsDataUrl(clienteLogoUrl);
    if (data) {
      try { doc.addImage(data, "PNG", ml, y, 30, 16); } catch { /* ignore */ }
    }
  }

  // Logo empresa (direita)
  if (empresa?.logoUrl) {
    const data = await loadImageAsDataUrl(empresa.logoUrl);
    if (data) {
      try { doc.addImage(data, "PNG", pw - mr - 32, y, 32, 16); } catch { /* ignore */ }
    }
  }

  // Centro: Linhas 1-4 do cadastro do cliente (empilhadas)
  doc.setTextColor(...DARK);
  const c: any = cliente || {};
  const linhas = [c.relLinha1, c.relLinha2, c.relLinha3, c.relLinha4].map((s) => s || "");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  if (linhas[0]) doc.text(linhas[0], pw / 2, y + 3.5, { align: "center" });
  doc.setFontSize(7.5);
  if (linhas[1]) doc.text(linhas[1], pw / 2, y + 7.5, { align: "center" });
  if (linhas[2]) doc.text(linhas[2], pw / 2, y + 11.5, { align: "center" });
  if (linhas[3]) doc.text(linhas[3], pw / 2, y + 16, { align: "center" });

  // Título principal
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("ORDEM DE SERVIÇO DE MANUTENÇÃO", pw / 2, y + 23, { align: "center" });

  // Caixa do número da OS (direita) — formato: NUMERO-CAP/ANO-TIPO
  const anoOS = (() => {
    const d = os.createdAt ? new Date(os.createdAt) : new Date();
    return isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  })();
  const numeroFormatado = emBranco ? "" : numeroIdentificador || `${String(os.numero).padStart(2, "0")}-${cliente?.cap || "0"}/${anoOS}-${os.tipoOs?.sigla || ""}`;
  const boxW = 38, boxH = 8;
  const boxX = pw - mr - boxW;
  const boxY = y + 19;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.4);
  doc.rect(boxX, boxY, boxW, boxH);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(numeroFormatado, boxX + boxW / 2, boxY + 5.5, { align: "center" });

  y += 30;

  // ===== INFO TABLE: Unidade Requisitante / Data Aprovação =====
  const localText = os.localDescricao || "";
  const dataCriacao = fmtDateTime(os.createdAt);
  const dataValidacao = (() => {
    const h = (os.historico || []).find((h: any) => h.situacao === "Validada");
    return h ? fmtDateTime(h.data) : "";
  })();
  const dataSolicitacao = (() => {
    // Tenta data do histórico "Aberta" como aproximação
    const h = (os.historico || []).find((h: any) => h.situacao === "Aberta");
    return h ? fmtDateTime(h.data) : dataCriacao;
  })();
  const dataExecucao = os.dataInicio
    ? `${fmtDate(os.dataInicio)}${os.horaInicio ? ` ${os.horaInicio}` : ""}`
    : "";

  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 1.8, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], valign: "middle" },
    body: [
      [
        { content: "Unidade Requisitante:", styles: { fontStyle: "bold", fontSize: 7.5, halign: "left" } },
        { content: localText || vazio, styles: { fontStyle: "bold", fontSize: 9.5, halign: "left" } },
        { content: "Data aprovação:", styles: { fontStyle: "bold", fontSize: 7.5, halign: "left" } },
        { content: dataValidacao || vazio, styles: { fontStyle: "bold", fontSize: 9, halign: "center" } },
      ],
    ],
    columnStyles: {
      0: { cellWidth: cw * 0.16 },
      1: { cellWidth: cw * 0.50 },
      2: { cellWidth: cw * 0.14 },
      3: { cellWidth: cw * 0.20 },
    },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY;

  // ===== Datas: Solicitação / Execução, Pavimento / Setor =====
  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], halign: "center", valign: "middle" },
    body: [
      [
        { content: "Data da Solicitação:", styles: { fontStyle: "bold" } },
        { content: dataSolicitacao || vazio, styles: { fontStyle: "bold" } },
        { content: "Data de Execução:", styles: { fontStyle: "bold" } },
        { content: dataExecucao || vazio, styles: { fontStyle: "bold" } },
      ],
      [
        { content: "Pavimento:", styles: { fontStyle: "bold" } },
        { content: os.pavimentoDescricao || vazio, styles: { fontStyle: "bold" } },
        { content: "Setor:", styles: { fontStyle: "bold" } },
        { content: os.setorDescricao || vazio, styles: { fontStyle: "bold" } },
      ],
      [
        { content: "Processo:", styles: { fontStyle: "bold" } },
        {
          content: (() => {
            const contratos = (cliente as any)?.contratos || [];
            const ativo = contratos.find((c: any) => c?.numero) || contratos[0];
            return emBranco ? "" : ativo?.numero || "-";
          })(),
          styles: { fontStyle: "bold" },
        },
        { content: "Tipo de serviço:", styles: { fontStyle: "bold" } },
        { content: os.categoria || os.servico || vazio, styles: { fontStyle: "bold" } },
      ],
    ],
    columnStyles: {
      0: { cellWidth: cw * 0.22 }, 1: { cellWidth: cw * 0.28 },
      2: { cellWidth: cw * 0.22 }, 3: { cellWidth: cw * 0.28 },
    },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY + 4;

  // ===== Descrição do Serviço Pretendido + Nome do Solicitante =====
  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30] },
    body: [
      [
        { content: `Descrição do Serviço Pretendido — Nº da SS: ${emBranco ? "" : os.solicitacaoNumero || "-"}`, styles: { fontSize: 6.5 } },
        { content: "Nome do solicitante:", styles: { fontSize: 6.5 } },
      ],
      [
        { content: os.descricaoServicos || "", styles: { fontStyle: "bold", minCellHeight: 14, valign: "middle" } },
        { content: os.solicitante || vazio, styles: { fontStyle: "bold", fontSize: 10, halign: "center", valign: "middle", minCellHeight: 14 } },
      ],
    ],
    columnStyles: { 0: { cellWidth: cw * 0.75 }, 1: { cellWidth: cw * 0.25 } },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY + 4;

  // ===== Aprovação da Fiscalização + Carimbo =====
  if (!fiocruz) {
  const fiscalizada = !!(os.historico || []).find((h: any) =>
    ["Executada", "Serviço Confirmado", "Validada"].includes(h.situacao)
  );
  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30] },
    body: [
      [
        { content: "Aprovação da Fiscalização", styles: { fontSize: 6.5 } },
        { content: "Carimbo e assinatura", styles: { fontSize: 6.5 } },
      ],
      [
        {
          content: aprovacaoTexto ?? (fiscalizada ? "Autorizado pelo Departamento de Engenharia / Fiscalização" : ""),
          styles: { fontStyle: "bold", halign: "center", valign: "middle", minCellHeight: 8, fontSize: 9 },
        },
        { content: "", styles: { minCellHeight: 8 } },
      ],
    ],
    columnStyles: { 0: { cellWidth: cw * 0.75 }, 1: { cellWidth: cw * 0.25 } },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY + 4;
  }

  // ===== MATERIAIS SCO =====
  // BDI: prioriza o contrato do cliente; cai para os.bdi se não houver
  const contratoBdi = (() => {
    const contratos = (cliente as any)?.contratos || [];
    return primeiroBdiInformado(contratos.map((c: any) => c?.bdi));
  })();
  const bdi = contratoBdi ?? primeiroBdiInformado([os.bdi]) ?? 0;
  const totalSCO = (os.materiais || []).reduce((s, m) => s + (Number(m.valorTotal) || 0), 0);
  const { valorBdi: bdiSCO, total: totalSCOcomBDI } = parcelasImpressasBdi(totalSCO, bdi);

  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], halign: "center", valign: "middle" },
    headStyles: { fillColor: [255, 255, 255], textColor: [30, 30, 30], fontStyle: "bold", lineColor: BORDER, lineWidth: 0.3 },
    columnStyles: {
      0: { cellWidth: cw * 0.13 },
      1: { cellWidth: cw * 0.45, halign: "left" },
      2: { cellWidth: cw * 0.08 },
      3: { cellWidth: cw * 0.08 },
      4: { cellWidth: cw * 0.13, halign: "right" },
      5: { cellWidth: cw * 0.13, halign: "right" },
    },
    head: [
      ...(titulosQuadros.tabela ? [[{ content: titulosQuadros.tabela, colSpan: 6, styles: { fontStyle: "bold" as const, halign: "center" as const, fillColor: [240, 240, 240] as [number, number, number] } }]] : []),
      ["Código", "Descrição", "Und", "Qtd", "Pr. Unit.", "Pr. Total"],
    ],
    body: (() => {
      const rows: any[] = (os.materiais || []).map((m: MaterialOS) => [
        m.codigo || "",
        m.descricao || "",
        m.unidade || "",
        String(m.quantidade ?? ""),
        fmtBRL(Number(m.valorUnitario) || 0),
        fmtBRL(Number(m.valorTotal) || 0),
      ]);
      if (rows.length === 0) {
        rows.push(emBranco ? ["", "", "", "", "", ""] : [{ content: "Sem materiais SCO", colSpan: 6, styles: { fontStyle: "italic", textColor: [120, 120, 120] } }]);
      }
      rows.push([
        { content: rotulosTabela?.totalItens ?? (fiocruz ? "TOTAL MATERIAL SCO" : "TOTAL MATERIAL TABELA"), colSpan: 5, styles: { fontStyle: "bold", halign: "right" } },
        { content: valor(totalSCO), styles: { fontStyle: "bold", halign: "right" } },
      ]);
      rows.push([
        { content: rotuloBdi, colSpan: 4, styles: { fontStyle: "bold", halign: "left" } },
        { content: emBranco ? "" : `${bdi.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`, styles: { fontStyle: "bold", halign: "right" } },
        { content: valor(bdiSCO), styles: { fontStyle: "bold", halign: "right" } },
      ]);
      rows.push([
        { content: rotulosTabela?.totalComBdi ?? (fiocruz ? "TOTAL SCO + BDI" : "TOTAL TABELA + BDI"), colSpan: 5, styles: { fontStyle: "bold", halign: "right", fillColor: [240, 240, 240] } },
        { content: valor(totalSCOcomBDI), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 240, 240] } },
      ]);
      return rows;
    })(),
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY + 2;

  // ===== MATERIAIS DE ESTOQUE =====
  const totalEst = (os.materiaisEstoque || []).reduce((s, m) => s + (Number(m.valorTotal) || 0), 0);
  const { valorBdi: bdiEst, total: totalEstcomBDI } = parcelasImpressasBdi(totalEst, bdi);

  if (secoes.totalGeralAvulso) (await getAutoTable())(doc, {
    startY: y - 2,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 1.5, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], fontStyle: "bold", halign: "right", valign: "middle", fillColor: [220, 220, 220] },
    columnStyles: { 0: { cellWidth: cw * 0.87 }, 1: { cellWidth: cw * 0.13 } },
    body: [[rotuloTotalGeral, valor(totalSCOcomBDI)]],
    margin: { left: ml, right: mr },
  });
  if (secoes.estoque) (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], halign: "center", valign: "middle" },
    columnStyles: {
      0: { cellWidth: cw * 0.13 },
      1: { cellWidth: cw * 0.45, halign: "left" },
      2: { cellWidth: cw * 0.08 },
      3: { cellWidth: cw * 0.08 },
      4: { cellWidth: cw * 0.13, halign: "right" },
      5: { cellWidth: cw * 0.13, halign: "right" },
    },
    body: (() => {
      const rows: any[] = [
        [{ content: titulosQuadros.estoque, colSpan: 6, styles: { fontStyle: "bold", halign: "center", fillColor: [240, 240, 240] } }],
      ];
      const itens = os.materiaisEstoque || [];
      if (itens.length === 0) {
        rows.push(emBranco ? ["", "", "", "", "", ""] : [{ content: "Sem materiais de estoque", colSpan: 6, styles: { fontStyle: "italic", textColor: [120, 120, 120] } }]);
      } else {
        itens.forEach((m: MaterialOS) => {
          rows.push([
            m.codigo || "",
            m.descricao || "",
            m.unidade || "",
            String(m.quantidade ?? ""),
            fmtBRL(Number(m.valorUnitario) || 0),
            fmtBRL(Number(m.valorTotal) || 0),
          ]);
        });
      }
      rows.push([
        { content: "TOTAL MATERIAL ESTOQUE", colSpan: 5, styles: { fontStyle: "bold", halign: "right" } },
        { content: valor(totalEst), styles: { fontStyle: "bold", halign: "right" } },
      ]);
      rows.push([
        { content: rotuloBdi, colSpan: 4, styles: { fontStyle: "bold", halign: "left" } },
        { content: emBranco ? "" : `${bdi.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`, styles: { fontStyle: "bold", halign: "right" } },
        { content: valor(bdiEst), styles: { fontStyle: "bold", halign: "right" } },
      ]);
      rows.push([
        { content: "TOTAL MATERIAIS ESTOQUE + BDI", colSpan: 5, styles: { fontStyle: "bold", halign: "right", fillColor: [240, 240, 240] } },
        { content: valor(totalEstcomBDI), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 240, 240] } },
      ]);
      rows.push([
        { content: rotuloTotalGeral, colSpan: 5, styles: { fontStyle: "bold", halign: "right", fillColor: [220, 220, 220], fontSize: 9 } },
        { content: valor(somaImpressa(totalSCOcomBDI, totalEstcomBDI)), styles: { fontStyle: "bold", halign: "right", fillColor: [220, 220, 220], fontSize: 9 } },
      ]);
      return rows;
    })(),
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY + (fiocruz ? 2 : 4);

  const assinaturaFiscal = (assinaturas || []).find((a) => a.papel === "fiscal");
  let fiscalCellRect: any = null;

  if (fiocruz) {
    // ===== SERVIÇOS EVENTUAIS =====
    const eventuais = os.servicosEventuais || [];
    const totalEv = eventuais.reduce((acc, m) => acc + (Number(m.valorTotal) || 0), 0);
    // Serviços eventuais usam o "BDI Serviços" do contrato; sem ele, mantém o BDI geral.
    const bdiServ = (() => {
      const contratos = (cliente as any)?.contratos || [];
      return primeiroBdiInformado(contratos.map((c: any) => c?.bdiServicos)) ?? bdi;
    })();
    const { valorBdi: bdiEv, total: totalEvComBdi } = parcelasImpressasBdi(totalEv, bdiServ);
    if (secoes.eventuais) {
    doc.setFont("helvetica", "bolditalic");
    doc.setFontSize(7.5);
    doc.setTextColor(30, 30, 30);
    doc.text(titulosQuadros.eventuais, pw / 2, y + 3, { align: "center" });
    y += 5;
    (await getAutoTable())(doc, {
      startY: y,
      theme: "grid",
      styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], halign: "center", valign: "middle" },
      columnStyles: {
        0: { cellWidth: cw * 0.13 }, 1: { cellWidth: cw * 0.45, halign: "left" }, 2: { cellWidth: cw * 0.08 },
        3: { cellWidth: cw * 0.08 }, 4: { cellWidth: cw * 0.13, halign: "right" }, 5: { cellWidth: cw * 0.13, halign: "right" },
      },
      body: (() => {
        const rows: any[] = eventuais.map((m: MaterialOS) => [
          m.codigo || "", m.descricao || "", m.unidade || "", String(m.quantidade ?? ""),
          fmtBRL(Number(m.valorUnitario) || 0), fmtBRL(Number(m.valorTotal) || 0),
        ]);
        if (rows.length === 0) rows.push([{ content: "", colSpan: 6, styles: { minCellHeight: 6 } }]);
        rows.push([
          { content: "TOTAL SERVIÇOS EVENTUAIS", colSpan: 5, styles: { fontStyle: "bold", halign: "right" } },
          { content: valor(totalEv), styles: { fontStyle: "bold", halign: "right" } },
        ]);
        rows.push([
          { content: rotuloBdi, colSpan: 4, styles: { fontStyle: "bold", halign: "left" } },
          { content: emBranco ? "" : `${bdiServ.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`, styles: { fontStyle: "bold", halign: "right" } },
          { content: valor(bdiEv), styles: { fontStyle: "bold", halign: "right" } },
        ]);
        rows.push([
          { content: "TOTAL SERVIÇOS EVENTUAIS + BDI", colSpan: 5, styles: { fontStyle: "bold", halign: "right", fillColor: [240, 240, 240] } },
          { content: valor(totalEvComBdi), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 240, 240] } },
        ]);
        rows.push([
          { content: rotuloTotalGeral, colSpan: 5, styles: { fontStyle: "bold", halign: "right", fillColor: [220, 220, 220], fontSize: 9 } },
          { content: valor(somaImpressa(totalSCOcomBDI, totalEstcomBDI, totalEvComBdi)), styles: { fontStyle: "bold", halign: "right", fillColor: [220, 220, 220], fontSize: 9 } },
        ]);
        return rows;
      })(),
      margin: { left: ml, right: mr },
    });
    }
    if (rotuloBarraBdiGeral) {
      const barra = totalGruposComBdiGeral([totalSCOcomBDI, totalEstcomBDI, totalEvComBdi], (cliente as any)?.contratos);
      (await getAutoTable())(doc, {
        startY: (doc as any).lastAutoTable.finalY + 2,
        theme: "grid",
        styles: { fontSize: 9, cellPadding: 1.8, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30], fontStyle: "bold", halign: "right", valign: "middle", fillColor: [205, 205, 205] },
        columnStyles: { 0: { cellWidth: cw * 0.87 }, 1: { cellWidth: cw * 0.13 } },
        body: [[`${rotuloBarraBdiGeral} (${barra.bdiGeral.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%)`, valor(barra.total)]],
        margin: { left: ml, right: mr },
      });
    }
    y = (doc as any).lastAutoTable.finalY + 4;

    // ===== Carimbo e assinatura (caixa à direita) =====
    const ph = doc.internal.pageSize.getHeight();
    const boxW2 = cw * 0.31, headH = 4, bodyH = 28;
    if (y + headH + bodyH > ph - 12) { doc.addPage(); y = 18; }
    const bx = ml + cw - boxW2;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.rect(bx, y, boxW2, headH);
    doc.rect(bx, y + headH, boxW2, bodyH);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.text("Carimbo e assinatura / Assinatura eletrônica", bx + boxW2 / 2, y + 2.8, { align: "center" });
    // Profissionais que executaram a O.S. (à esquerda da caixa de assinatura)
    const profW = cw - boxW2 - 3;
    doc.rect(ml, y, profW, headH);
    doc.rect(ml, y + headH, profW, bodyH);
    doc.text("Profissional(is) responsável(is) pela execução", ml + profW / 2, y + 2.8, { align: "center" });
    const profs = (os.profissionais || []).filter((p) => (p.nome || "").trim());
    if (!emBranco && profs.length) {
      doc.setFontSize(8);
      let py = y + headH + 4.5;
      for (const p of profs) {
        const linha = doc.splitTextToSize(`• ${p.nome.trim()}${p.cargo ? ` — ${p.cargo}` : ""}`, profW - 4);
        if (py + 3.5 * linha.length > y + headH + bodyH - 1) { doc.text("...", ml + 2, py); break; }
        doc.text(linha, ml + 2, py);
        py += 3.8 * linha.length;
      }
    }
    fiscalCellRect = { x: bx, y: y + headH, w: boxW2, h: bodyH };
    y += headH + bodyH + 4;
  } else {
  // ===== DADOS FINAIS / Avaliação + Carimbo gerente =====
  const validada = os.situacao === "Validada";
  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30] },
    didDrawCell: (data: any) => {
      // captura o retângulo da célula com rowSpan (carimbo/assinatura)
      if (data.section === "body" && data.row.index === 1 && data.column.index === 2) {
        fiscalCellRect = { x: data.cell.x, y: data.cell.y, w: data.cell.width, h: data.cell.height };
      }
    },
    body: [
      [
        { content: "DADOS FINAIS:", colSpan: 2, styles: { fontStyle: "bold", fontSize: 7 } },
        { content: "Carimbo e assinatura / Assinatura eletrônica", styles: { fontSize: 6.5, halign: "center" } },
      ],
      [
        { content: "Qual a avaliação do requisitante quanto à execução do serviço solicitado nesta OS?", colSpan: 2, styles: { fontSize: 7 } },
        { content: "", rowSpan: 4, styles: { minCellHeight: 13 } },
      ],
      [
        { content: validada ? "X" : "", styles: { halign: "center", valign: "middle", fontStyle: "bold", fontSize: 11, minCellHeight: 3 } },
        { content: "A CONTENTO", styles: { fontStyle: "bold", valign: "middle", minCellHeight: 3, fontSize: 7 } },
      ],
      [
        { content: "", styles: { halign: "center", valign: "middle", fontStyle: "bold", fontSize: 11, minCellHeight: 3 } },
        { content: "NÃO A CONTENTO", styles: { fontStyle: "bold", valign: "middle", minCellHeight: 3, fontSize: 7 } },
      ],
      [
        { content: "OBSERVAÇÕES:", colSpan: 2, styles: { fontSize: 7, fontStyle: "bold" } },
      ],
    ],
    columnStyles: {
      0: { cellWidth: cw * 0.15 },
      1: { cellWidth: cw * 0.42 },
      2: { cellWidth: cw * 0.43 },
    },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY;
  }

  // Renderiza assinatura do fiscal dentro do retângulo "Carimbo e assinatura / Assinatura eletrônica"
  if (assinaturaFiscal && fiscalCellRect) {
    const r = fiscalCellRect;
    const verifyUrl = `${window.location.origin}/verificar-assinatura/${assinaturaFiscal.codigo_verificador}`;
    const qrDataUrl = await gerarQRCodeDataUrl(verifyUrl);
    const qrSize = 13;
    const qrX = r.x + r.w - qrSize - 2;
    const qrY = r.y + 2;
    if (qrDataUrl) {
      try { doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize); } catch { /* ignore */ }
    }
    const textX = r.x + 2;
    let textY = r.y + 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(30, 30, 30);
    doc.text("Fiscal — Assinado Eletronicamente", textX, textY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    textY += 3.5;
    const nomeLines = doc.splitTextToSize(`Signatário: ${assinaturaFiscal.signatario_nome}`, r.w - qrSize - 6);
    doc.text(nomeLines, textX, textY);
    textY += 3.5 * nomeLines.length;
    if (assinaturaFiscal.signatario_cargo) {
      doc.text(`Cargo: ${assinaturaFiscal.signatario_cargo}`, textX, textY);
      textY += 3.5;
    }
    if (assinaturaFiscal.signatario_matricula) {
      doc.text(`Matrícula: ${assinaturaFiscal.signatario_matricula}`, textX, textY);
      textY += 3.5;
    }
    doc.text(`Data/Hora: ${fmtDateTime(assinaturaFiscal.signed_at)}`, textX, textY);
    textY += 3.5;
    doc.text(`IP: ${assinaturaFiscal.ip_origem || "-"}`, textX, textY);
    textY += 3.5;
    doc.setFontSize(6);
    const codLines = doc.splitTextToSize(`Código: ${assinaturaFiscal.codigo_verificador}`, r.w - 4);
    doc.text(codLines, textX, textY);
    textY += 3 * codLines.length;
    doc.setTextColor(80, 80, 80);
    const baseLegal = "LEI Nº 14.063, DE 23 DE SETEMBRO DE 2020";
    const legalLines = doc.splitTextToSize(baseLegal, r.w - 4);
    doc.text(legalLines, textX, textY);
    doc.setTextColor(30, 30, 30);
  }

  // Caixa de observações grande
  if (!fiocruz) {
  const obsTexto = (os.observacoes || []).map((o: any) => `• ${o.descricao || ""}`).join("\n") || "";
  (await getAutoTable())(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2, lineColor: BORDER, lineWidth: 0.3, textColor: [30, 30, 30] },
    body: [[{ content: obsTexto, styles: { minCellHeight: 8, valign: "top" } }]],
    columnStyles: { 0: { cellWidth: cw } },
    margin: { left: ml, right: mr },
  });
  y = (doc as any).lastAutoTable.finalY + 4;
  }

  // ===== ASSINATURAS ELETRÔNICAS (somente solicitante; fiscal já foi renderizado acima) =====
  const assinaturasRestantes = (assinaturas || []).filter((a) => a.papel !== "fiscal");
  if (assinaturasRestantes.length > 0) {
    const ph = doc.internal.pageSize.getHeight();
    const espacoNecessario = 8 + assinaturasRestantes.length * 34;
    if (y + espacoNecessario > ph - 15) {
      doc.addPage();
      y = 18;
    }
    y = await renderAssinaturas(doc, assinaturasRestantes, y, ml, mr, cw);
  }
}

export function addContinuationHeaders(doc: jsPDF, osNumero?: number | string, clienteIdent?: string) {
  const pw = doc.internal.pageSize.getWidth();
  const ml = 12, mr = 12;
  const pages = doc.getNumberOfPages();
  for (let i = 2; i <= pages; i++) {
    doc.setPage(i);
    doc.setTextColor(80, 80, 80);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    const left = osNumero ? `Ordem de Serviço Nº ${osNumero}` : "Ordem de Serviço";
    doc.text(left, ml, 8);
    if (clienteIdent) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const leftWidth = doc.getTextWidth(left);
      const maxRightW = Math.max(30, pw - mr - (ml + leftWidth + 4));
      const truncated = (doc.splitTextToSize(clienteIdent, maxRightW)[0] as string) || clienteIdent;
      doc.text(truncated, pw - mr, 8, { align: "right" });
    }
    doc.setDrawColor(200, 200, 200);
    doc.line(ml, 10, pw - mr, 10);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.setFont("helvetica", "normal");
    doc.text(`Página ${i} de ${pages}`, pw - mr, 13, { align: "right" });
  }
}

export async function visualizarPdfOrdemServicoVazia(opts: RenderOSOptions): Promise<Blob> {
  const doc = new (await getJsPDF())({ compress: true, unit: "mm", format: "a4" });
  const modelo = await resolverModeloNome(opts.cliente);
  if (modelo === "Modelo_Educação") {
    await renderOrdemServicoEducacao(doc, { ...opts, emBranco: true });
  } else {
    await renderOS(doc, { ...opts, emBranco: true, ...opcoesLayoutOs(modelo) });
  }
  addContinuationHeaders(doc, "", opts.cliente?.nome || "");
  return doc.output("blob");
}

export async function gerarPdfOrdemServico(opts: RenderOSOptions) {
  const doc = new (await getJsPDF())({ compress: true, unit: "mm", format: "a4" });
  const modelo = await resolverModeloNome(opts.cliente);
  if (modelo === "Modelo_Educação") {
    await renderOrdemServicoEducacao(doc, opts);
  } else {
    await renderOS(doc, { ...opts, ...opcoesLayoutOs(modelo) });
  }
  const c: any = opts.cliente || {};
  const ident = [c.relLinha1, c.relLinha2, c.relLinha3, c.relLinha4]
    .map((s: any) => (s || "").toString().trim())
    .filter(Boolean)
    .join(" — ") || (opts.os.clienteNome || "");
  addContinuationHeaders(doc, formatNumeroAno(opts.os.numero, opts.os.createdAt), ident);
  doc.save(`OS_${formatNumeroAno(opts.os.numero, opts.os.createdAt)}_${(opts.os.clienteNome || "").replace(/\s+/g, "_")}.pdf`);
}

export async function gerarPdfOrdemServicoLote(lista: RenderOSOptions[]) {
  if (lista.length === 0) return;
  const doc = new (await getJsPDF())({ compress: true, unit: "mm", format: "a4" });
  for (let i = 0; i < lista.length; i++) {
    if (i > 0) doc.addPage();
    const modelo = await resolverModeloNome(lista[i].cliente);
    if (modelo === "Modelo_Educação") {
      await renderOrdemServicoEducacao(doc, lista[i]);
    } else {
      await renderOS(doc, { ...lista[i], ...opcoesLayoutOs(modelo) });
    }
  }
  addContinuationHeaders(doc);
  const nums = lista.map(l => formatNumeroAno(l.os.numero, l.os.createdAt)).join("_");
  doc.save(`OS_Lote_${nums}.pdf`);
}
