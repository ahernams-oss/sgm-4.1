import { useEffect, useMemo, useState } from "react";
import { FileText, FileSpreadsheet, BarChart3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import type { TomadorBusca } from "@/lib/buscaTomador";
import type { OrdemServico } from "@/contexts/OrdensServicoContext";
import type { Cliente } from "@/contexts/ClientesContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { fetchAll } from "@/lib/supabaseHelper";
import { formatNumeroAno } from "@/lib/formatNumero";
import { agruparPorCategoria, percentuaisOsPorLocal } from "@/lib/relatoriosOsAnalitico";
import { desenharPizzaOsLocal } from "@/lib/graficoPizzaOsLocal";
import { adicionarGraficoTiposOs, quantidadesPorTipoOs } from "@/lib/graficoTiposOs";
import { rankingMateriais } from "@/lib/relatorioMateriaisOs";
import { addHeader } from "@/lib/cabecalhoRelatoriosOs";
import { calcularValorTotalOS } from "@/lib/faturamentoClientes";

import type { jsPDF } from "jspdf";
import { adicionarCapaELaminaOS } from "@/lib/relatorioCapaOS";
const getJsPDF = async () => (await import("jspdf")).jsPDF;
const getAutoTable = async () => (await import("jspdf-autotable")).default;
import type * as XLSXTypes from "xlsx";
const getXLSX = async () => await import("xlsx");

type Periodo = "semanal" | "quinzenal" | "mensal" | "personalizado";
type TipoRelatorio = "fechamento_validadas" | "fechamento_local" | "fechamento_categoria" | "fechamento_faturadas" | "fechamento_faturadas_local" | "analitico" | "sintetico" | "financeiro" | "produtividade" | "situacao" | "ciclo_ss" | "ciclo_os" | "fotografico" | "analitico_categoria" | "analitico_local" | "mapeamento_estrutura" | "estrutura_contagem" | "estrutura_pavimento" | "analitico_tipo" | "materiais_geral" | "materiais_local" | "materiais_setor" | "materiais_categoria" | "materiais_unidade";

/** Tipos que travam a situação da OS (Validada/Faturada). */
const STATUS_FIXO: Partial<Record<TipoRelatorio, string>> = {
  fechamento_validadas: "Validada",
  fechamento_local: "Validada",
  fechamento_categoria: "Validada",
  fechamento_faturadas: "Faturada",
  fechamento_faturadas_local: "Faturada",
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ordens: OrdemServico[];
  clientes: (Pick<Cliente, "id" | "nome" | "contratos"> & { locais?: Cliente["locais"] })[];
}

const PERIODOS: { value: Periodo; label: string; desc: string }[] = [
  { value: "semanal", label: "Semanal", desc: "Últimos 7 dias." },
  { value: "quinzenal", label: "Quinzenal", desc: "Últimos 15 dias." },
  { value: "mensal", label: "Mensal", desc: "Últimos 30 dias." },
  { value: "personalizado", label: "Personalizado", desc: "Definir intervalo de datas." },
];

const TIPOS: { value: TipoRelatorio; label: string; desc: string }[] = [
  { value: "fechamento_validadas", label: "Fechamento (Validadas)", desc: "Apenas OSs Validadas — OS, Unidade, Categoria e Valor, com totais e gráfico por categoria." },
  { value: "fechamento_local", label: "Fechamento (Validadas) por Local", desc: "OSs Validadas segmentadas por Local, com resumo dos tipos de OS e gráfico ao final de cada local." },
  { value: "fechamento_categoria", label: "Fechamento por Categoria", desc: "Apenas OSs Validadas, agrupadas por categoria com Nº OS, Setor, Valor e Valor com BDI, totais e gráficos." },
  { value: "fechamento_faturadas", label: "Fechamento (Faturadas)", desc: "Apenas OSs Faturadas — OS, Unidade, Categoria e Valor, com totais e gráfico por categoria (período pela Data de Faturamento)." },
  { value: "fechamento_faturadas_local", label: "Fechamento (Faturadas) por Local", desc: "OSs Faturadas segmentadas por Local, com resumo dos tipos de OS e gráficos de valores por categoria em cada local e no consolidado geral (período pela Data de Faturamento)." },
  { value: "analitico", label: "Analítico (detalhado)", desc: "Lista completa de OSs com nº, cliente, situação, prioridade, datas e descrição." },
  { value: "analitico_categoria", label: "Analítico por Categoria de Serviço", desc: "OSs agrupadas por categoria de serviço, com detalhes, totais e gráfico por categoria." },
  { value: "analitico_local", label: "Analítico por Local", desc: "OSs agrupadas por local, com gráfico das categorias de cada local e gráfico consolidado por categoria ao final." },
  { value: "analitico_tipo", label: "Analítico por Tipo de OS", desc: "OSs agrupadas por tipo (Corretiva, Preventiva, Preditiva e demais), com subtotal por tipo e resumo geral." },
  { value: "materiais_geral", label: "Materiais mais utilizados", desc: "Materiais das OSs do período, do mais utilizado para o menos utilizado (quantidade)." },
  { value: "materiais_local", label: "Materiais mais utilizados por Local", desc: "Ranking de materiais por local, do mais utilizado para o menos utilizado." },
  { value: "materiais_setor", label: "Materiais mais utilizados por Setor", desc: "Ranking de materiais por setor, do mais utilizado para o menos utilizado." },
  { value: "materiais_categoria", label: "Materiais mais utilizados por Categoria", desc: "Quantidades subdivididas pela categoria do código (AD, MAT, IT...)." },
  { value: "materiais_unidade", label: "Materiais mais utilizados por Unidade", desc: "Blocos por unidade (m2, kg, h...), da maior quantidade para a menor em cada bloco." },
  { value: "sintetico", label: "Sintético (resumo)", desc: "Resumo por situação e por cliente, com totais." },
  { value: "financeiro", label: "Financeiro", desc: "Totais de materiais SCO, estoque, BDI e total geral por OS." },
  { value: "produtividade", label: "Produtividade", desc: "OSs por operador/profissional com tempo médio de execução." },
  { value: "situacao", label: "Por Situação", desc: "Quantidade e percentual de OSs em cada situação no período." },
  { value: "ciclo_ss", label: "Ciclo de Vida — Solicitações (SS)", desc: "Tempo entre solicitação, aprovação e conclusão (baseado no workflow), com médias." },
  { value: "ciclo_os", label: "Ciclo de Vida — Ordens de Serviço (OS)", desc: "Tempo entre as situações do workflow até a confirmação/validação, com tempos médios." },
  { value: "mapeamento_estrutura", label: "Mapeamento de Estrutura", desc: "Cliente › Local › Pavimento › Setores cadastrados (usa apenas o filtro de Cliente)." },
  { value: "estrutura_contagem", label: "Estrutura — Contagem de Setores", desc: "Cliente, Local, Pavimento e Setor, com total de setores por local e total geral." },
  { value: "estrutura_pavimento", label: "Estrutura — Setores por Pavimento", desc: "Cliente › Local › Pavimento › Setores, com total de setores ao final de cada pavimento." },
  { value: "fotografico", label: "Relatório Fotográfico", desc: "Capa institucional, cabeçalho de cada OS e as imagens registradas na OS (somente PDF)." },
];

// Presentation groups preserve the report identifiers and export paths.
const GRUPOS_RELATORIOS: { value: string; label: string; tipos: TipoRelatorio[] }[] = [
  { value: "fechamentos", label: "Fechamentos", tipos: ["fechamento_validadas", "fechamento_local", "fechamento_categoria", "fechamento_faturadas", "fechamento_faturadas_local"] },
  { value: "analiticos", label: "Analíticos", tipos: ["analitico", "analitico_categoria", "analitico_local", "analitico_tipo", "fotografico"] },
  { value: "sinteticos", label: "Sintéticos", tipos: ["sintetico", "financeiro", "produtividade", "situacao"] },
  { value: "ciclos", label: "Ciclos de Vida", tipos: ["ciclo_ss", "ciclo_os"] },
  { value: "materiais", label: "Materiais", tipos: ["materiais_geral", "materiais_local", "materiais_setor", "materiais_categoria", "materiais_unidade"] },
  { value: "estruturas", label: "Estruturas", tipos: ["mapeamento_estrutura", "estrutura_contagem", "estrutura_pavimento"] },
];

const fmtBRL = (n: number) => `R$ ${(Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtData = (d?: string) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("pt-BR");
};
const fmtDataHora = (d?: string | null) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

function addFooter(doc: jsPDF) {
  const pages = doc.getNumberOfPages();
  const ph = doc.internal.pageSize.getHeight();
  const pw = doc.internal.pageSize.getWidth();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(150);
    doc.text(`Página ${i} de ${pages}`, pw / 2, ph - 8, { align: "center" });
  }
}

const totalOS = (o: OrdemServico) => {
  const sco = (o.materiais || []).reduce((s, m) => s + (Number(m.valorTotal) || 0), 0);
  const est = (o.materiaisEstoque || []).reduce((s, m) => s + (Number(m.valorTotal) || 0), 0);
  const bdi = Number(String(o.bdi || 0).replace(",", ".")) || 0;
  const total = calcularValorTotalOS(o);
  return { sco, est, bdi, total };
};

export default function RelatorioFechamentoOSDialog({ open, onOpenChange, ordens, clientes }: Props) {
  const { empresa } = useEmpresa();
  const [solicitacoes, setSolicitacoes] = useState<any[]>([]);
  useEffect(() => {
    if (!open) return;
    fetchAll("solicitacoes_servicos", "numero")
      .then(rows => setSolicitacoes((rows || []).map((r: any) => ({
        id: r.id,
        numero: r.numero ?? 0,
        clienteId: r.cliente_id ?? "",
        clienteNome: r.cliente_nome ?? "",
        situacao: r.situacao ?? "",
        createdAt: r.created_at ?? "",
        dataHoraSolicitacao: r.data_hora_solicitacao ?? "",
        historico: Array.isArray(r.historico) ? r.historico : [],
      }))))
      .catch(() => setSolicitacoes([]));
  }, [open]);
  const [periodo, setPeriodo] = useState<Periodo>("semanal");
  const [tipo, setTipo] = useState<TipoRelatorio>("fechamento_validadas");
  const [clienteSel, setClienteSel] = useState<string>("todos");
  const [situacaoSel, setSituacaoSel] = useState<string>("todas");
  const [localSel, setLocalSel] = useState<string>("todos");
  const [dataInicio, setDataInicio] = useState<string>("");
  const [dataFim, setDataFim] = useState<string>("");
  const [orientacao, setOrientacao] = useState<"p" | "l">("p");

  const intervalo = useMemo(() => {
    const fim = new Date();
    const ini = new Date();
    if (periodo === "semanal") ini.setDate(fim.getDate() - 7);
    else if (periodo === "quinzenal") ini.setDate(fim.getDate() - 15);
    else if (periodo === "mensal") ini.setDate(fim.getDate() - 30);
    else {
      if (dataInicio) ini.setTime(new Date(dataInicio).getTime());
      if (dataFim) fim.setTime(new Date(dataFim).getTime());
    }
    return { ini, fim };
  }, [periodo, dataInicio, dataFim]);

  const capaInfo = () => {
    const cli = clienteSel !== "todos" ? clientes.find(c => c.id === clienteSel) : undefined;
    const fmt = (d: Date) => d.toLocaleDateString("pt-BR");
    return {
      cliente: cli?.nome || "TODOS OS CLIENTES",
      contrato: cli?.contratos?.[0]?.numero || "",
      periodo: `${fmt(intervalo.ini)} a ${fmt(intervalo.fim)}`,
    };
  };

  const ordensFiltradas = useMemo(() => {
    const { ini, fim } = intervalo;
    const iniMs = ini.setHours(0, 0, 0, 0);
    const fimMs = fim.setHours(23, 59, 59, 999);
    const statusFixo = STATUS_FIXO[tipo];
    const porFaturamento = statusFixo === "Faturada";
    return ordens.filter(o => {
      const base = porFaturamento ? (o.dataFaturamento || o.faturadoEm || o.createdAt) : o.createdAt;
      const ref = base ? new Date(base).getTime() : 0;
      if (isNaN(ref) || ref < iniMs || ref > fimMs) return false;
      if (clienteSel !== "todos" && o.clienteId !== clienteSel) return false;
      if (localSel !== "todos" && (o.localDescricao || "SEM LOCAL") !== localSel) return false;
      if (statusFixo) {
        if (o.situacao !== statusFixo) return false;
      } else if (situacaoSel !== "todas" && o.situacao !== situacaoSel) return false;
      return true;
    });
  }, [ordens, intervalo, clienteSel, situacaoSel, localSel, tipo]);

  const situacoesUnicas = useMemo(() => Array.from(new Set(ordens.map(o => o.situacao).filter(Boolean))), [ordens]);
  const locaisUnicos = useMemo(
    () => Array.from(new Set(
      ordens
        .filter(o => clienteSel === "todos" || o.clienteId === clienteSel)
        .map(o => o.localDescricao || "SEM LOCAL")
    )).sort((a, b) => a.localeCompare(b)),
    [ordens, clienteSel],
  );

  // Reseta o local quando ele não pertence mais ao cliente selecionado
  useEffect(() => {
    if (localSel !== "todos" && !locaisUnicos.includes(localSel)) setLocalSel("todos");
  }, [locaisUnicos, localSel]);

  const filtrosLabel = useMemo(() => {
    const parts: string[] = [];
    parts.push(`Período: ${fmtData(intervalo.ini.toISOString())} a ${fmtData(intervalo.fim.toISOString())}`);
    if (clienteSel !== "todos") parts.push(`Cliente: ${clientes.find(c => c.id === clienteSel)?.nome}`);
    if (localSel !== "todos") parts.push(`Local: ${localSel}`);
    if (situacaoSel !== "todas") parts.push(`Situação: ${situacaoSel}`);
    return parts.join(" | ");
  }, [intervalo, clienteSel, situacaoSel, localSel, clientes]);

  const buildData = (): { titulo: string; columns: string[]; rows: string[][]; orientation: "p" | "l" } => {
    const periodoLabel = PERIODOS.find(p => p.value === periodo)?.label || "";
    const tituloBase = `Fechamento ${periodoLabel} de OS`;

    if (tipo === "analitico") {
      let tTotal = 0;
      const rows = ordensFiltradas.map(o => {
        const { total } = totalOS(o);
        tTotal += total;
        return [
          String(o.numero), o.clienteNome || "-", o.setorDescricao || "-",
          o.tipoOs?.descricao || "-", o.prioridade || "-", o.situacao || "-",
          fmtDataHora(o.createdAt), fmtData(o.dataInicio), fmtData(o.dataTermino),
          o.solicitante || "-", fmtBRL(total),
        ];
      });
      rows.push(["", "", "", "", "", "", "", "", "", `TOTAL (${ordensFiltradas.length} OS)`, fmtBRL(tTotal)]);
      return {
        titulo: `${tituloBase} — Analítico`,
        columns: ["Nº", "Cliente", "Setor", "Tipo", "Prioridade", "Situação", "Abertura", "Início", "Término", "Solicitante", "Total"],
        rows, orientation: "l",
      };
    }

    if (tipo === "analitico_tipo") {
      const nomeTipo = (o: (typeof ordensFiltradas)[number]) => (o.tipoOs?.descricao || o.tipoOs?.sigla || "SEM TIPO").trim().toUpperCase();
      const grupos = new Map<string, typeof ordensFiltradas>();
      ordensFiltradas.forEach(o => { const k = nomeTipo(o); grupos.set(k, [...(grupos.get(k) || []), o]); });
      const chaves = Array.from(grupos.keys()).sort((a, b) => a.localeCompare(b, "pt-BR"));
      const rows: string[][] = [];
      let tGeral = 0;
      const resumo: [string, string, number][] = [];
      chaves.forEach(k => {
        const lista = [...(grupos.get(k) || [])].sort((a, b) => Number(a.numero) - Number(b.numero));
        rows.push([`— ${k} —`, "", "", "", "", "", "", ""]);
        let tTipo = 0;
        lista.forEach(o => {
          const { total } = totalOS(o);
          tTipo += total;
          rows.push([String(o.numero), k, o.clienteNome || "-", o.localDescricao || "-", o.setorDescricao || "-", o.situacao || "-", fmtDataHora(o.createdAt), fmtBRL(total)]);
        });
        tGeral += tTipo;
        rows.push(["", "", "", "", "", "", `Subtotal ${k} (${lista.length} OS)`, fmtBRL(tTipo)]);
        resumo.push([k, String(lista.length), tTipo]);
      });
      const qtd = ordensFiltradas.length || 1;
      rows.push(["— RESUMO POR TIPO —", "", "", "", "", "", "", ""]);
      resumo.forEach(([k, n, v]) => rows.push([k, "", "", "", "", `${((Number(n) / qtd) * 100).toFixed(1)}%`, `${n} OS`, fmtBRL(Number(v))]));
      rows.push(["", "", "", "", "", "", `TOTAL GERAL (${ordensFiltradas.length} OS)`, fmtBRL(tGeral)]);
      return {
        titulo: `${tituloBase} — Analítico por Tipo de OS`,
        columns: ["Nº", "Tipo", "Cliente", "Local", "Setor", "Situação", "Abertura", "Total"],
        rows, orientation: "l",
      };
    }

    if (tipo.startsWith("materiais_")) {
      const modo = tipo.replace("materiais_", "") as "geral" | "local" | "setor" | "categoria" | "unidade";
      const lista = rankingMateriais(ordensFiltradas, modo);
      const fq = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
      const rotulo = { geral: "", local: "Local", setor: "Setor", categoria: "Categoria", unidade: "Unidade" }[modo];
      const rows: string[][] = [];
      let atual: string | null = null, pos = 0, tq = 0, tv = 0, gq = 0, gv = 0;
      const fechar = () => { if (atual !== null && modo !== "geral") rows.push(["", "", `Subtotal ${atual}`, modo === "unidade" ? atual : "", fq(tq), "", fmtBRL(tv)]); };
      lista.forEach(r => {
        if (r.grupo !== atual) { fechar(); atual = r.grupo; pos = 0; tq = 0; tv = 0; if (modo !== "geral") rows.push([`— ${rotulo}: ${r.grupo} —`, "", "", "", "", "", ""]); }
        pos++; tq += r.quantidade; tv += r.valor; gq += r.quantidade; gv += r.valor;
        rows.push([String(pos), r.codigo || "-", r.descricao || "-", r.unidade || "-", fq(r.quantidade), String(r.ordens), fmtBRL(r.valor)]);
      });
      fechar();
      rows.push(["", "", `TOTAL GERAL (${ordensFiltradas.length} OS)`, "", modo === "unidade" ? "" : fq(gq), "", fmtBRL(gv)]);
      return {
        titulo: `${tituloBase} — Materiais mais utilizados${rotulo ? ` por ${rotulo}` : ""}`,
        columns: ["#", "Código", "Descrição", "Un.", "Quantidade", "Nº OS", "Valor"],
        rows, orientation: "l",
      };
    }

    if (tipo === "sintetico") {
      const porSituacao = new Map<string, number>();
      const porCliente = new Map<string, number>();
      ordensFiltradas.forEach(o => {
        porSituacao.set(o.situacao, (porSituacao.get(o.situacao) || 0) + 1);
        porCliente.set(o.clienteNome, (porCliente.get(o.clienteNome) || 0) + 1);
      });
      const rows: string[][] = [];
      rows.push(["— Por Situação —", ""]);
      Array.from(porSituacao.entries()).forEach(([k, v]) => rows.push([k, String(v)]));
      rows.push(["— Por Cliente —", ""]);
      Array.from(porCliente.entries()).forEach(([k, v]) => rows.push([k, String(v)]));
      rows.push(["TOTAL GERAL", String(ordensFiltradas.length)]);
      return { titulo: `${tituloBase} — Sintético`, columns: ["Categoria", "Quantidade"], rows, orientation: "p" };
    }

    if (tipo === "financeiro") {
      let tSco = 0, tEst = 0, tTot = 0;
      const rows = ordensFiltradas.map(o => {
        const { sco, est, bdi, total } = totalOS(o);
        tSco += sco; tEst += est; tTot += total;
        return [
          String(o.numero), o.clienteNome || "-", o.situacao,
          fmtBRL(sco), fmtBRL(est), `${bdi.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`, fmtBRL(total),
        ];
      });
      rows.push(["", "", "TOTAIS", fmtBRL(tSco), fmtBRL(tEst), "-", fmtBRL(tTot)]);
      return {
        titulo: `${tituloBase} — Financeiro`,
        columns: ["Nº", "Cliente", "Situação", "Mat. SCO", "Mat. Estoque", "BDI", "Total"],
        rows, orientation: "l",
      };
    }

    if (tipo === "produtividade") {
      const porOp = new Map<string, { qtd: number; tempos: number[] }>();
      ordensFiltradas.forEach(o => {
        const nome = o.operadorNome || "Não atribuído";
        const acc = porOp.get(nome) || { qtd: 0, tempos: [] };
        acc.qtd += 1;
        if (o.dataInicio && o.dataTermino) {
          const ini = new Date(o.dataInicio).getTime();
          const fim = new Date(o.dataTermino).getTime();
          if (!isNaN(ini) && !isNaN(fim) && fim >= ini) acc.tempos.push((fim - ini) / (1000 * 60 * 60 * 24));
        }
        porOp.set(nome, acc);
      });
      const rows = Array.from(porOp.entries()).map(([nome, v]) => {
        const media = v.tempos.length === 0 ? 0 : v.tempos.reduce((s, t) => s + t, 0) / v.tempos.length;
        return [nome, String(v.qtd), `${media.toFixed(1)} dias`];
      });
      const totalQtd = rows.reduce((s, r) => s + (Number(r[1]) || 0), 0);
      const mediaGeral = rows.length === 0 ? 0 : rows.reduce((s, r) => s + parseFloat(r[2]), 0) / rows.length;
      rows.push(["TOTAL", String(totalQtd), `${mediaGeral.toFixed(1)} dias (média)`]);
      return { titulo: `${tituloBase} — Produtividade`, columns: ["Operador", "Qtd OSs", "Tempo Médio"], rows, orientation: "p" };
    }

    // situacao
    const map = new Map<string, number>();
    ordensFiltradas.forEach(o => map.set(o.situacao, (map.get(o.situacao) || 0) + 1));
    const total = ordensFiltradas.length || 1;
    const rows = Array.from(map.entries()).map(([s, q]) => [s, String(q), `${((q / total) * 100).toFixed(1)}%`]);
    rows.push(["TOTAL", String(ordensFiltradas.length), "100%"]);
    return { titulo: `${tituloBase} — Por Situação`, columns: ["Situação", "Quantidade", "% do Total"], rows, orientation: "p" };
  };

  const loadImg = async (url: string): Promise<string | null> => {
    try {
      const r = await fetch(url); const b = await r.blob();
      return await new Promise<string>(res => { const fr = new FileReader(); fr.onloadend = () => res(fr.result as string); fr.readAsDataURL(b); });
    } catch { return null; }
  };

  const PIE_COLORS = ["#1e3a6b", "#2a8819", "#e7b73b", "#dc2626", "#7dd3fc", "#8b4513", "#6b7280", "#9333ea", "#0ea5e9", "#f97316"];
  const hexToRgb = (h: string): [number, number, number] => {
    const s = h.replace("#", "");
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  };

  const drawPieChart = (categorias: { nome: string; valor: number; pct: number }[]): string => {
    const size = 400;
    const cx = size / 2, cy = size / 2, r = 150;
    const total = categorias.reduce((s, c) => s + c.valor, 0) || 1;
    let acc = -Math.PI / 2;
    const canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size);
    categorias.forEach((c, i) => {
      const ang = (c.valor / total) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, acc, acc + ang);
      ctx.closePath();
      ctx.fillStyle = PIE_COLORS[i % PIE_COLORS.length]; ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      const mid = acc + ang / 2;
      const lx = cx + Math.cos(mid) * (r * 0.65);
      const ly = cy + Math.sin(mid) * (r * 0.65);
      if (c.pct >= 3) {
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Helvetica"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(`${c.pct.toFixed(2)}%`, lx, ly);
      }
      acc += ang;
    });
    return canvas.toDataURL("image/png");
  };

  const exportarFechamentoValidadas = async (formato: "pdf" | "excel") => {
    const faturadas = tipo === "fechamento_faturadas";
    const statusLabel = faturadas ? "FATURADAS" : "VALIDADAS";
    const fileBaseFech = faturadas ? "relatorio_fechamento_faturadas" : "relatorio_fechamento_validadas";
    const clienteNome = clienteSel !== "todos"
      ? (clientes.find(c => c.id === clienteSel)?.nome || "TODOS OS CLIENTES")
      : "TODOS OS CLIENTES";
    const dataIni = fmtData(intervalo.ini.toISOString());
    const dataFimStr = fmtData(intervalo.fim.toISOString());

    // Mesma base da grade: materiais SCO + estoque com o BDI salvo na O.S.
    const catMap = new Map<string, number>();
    let totalGeral = 0;
    ordensFiltradas.forEach(o => {
      const total = calcularValorTotalOS(o);
      totalGeral += total;
      const cat = o.categoria || "SEM CATEGORIA";
      catMap.set(cat, (catMap.get(cat) || 0) + total);
    });
    const catList = Array.from(catMap.entries())
      .map(([nome, valor]) => ({ nome, valor, pct: totalGeral > 0 ? (valor / totalGeral) * 100 : 0 }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    const tiposOs = quantidadesPorTipoOs(ordensFiltradas);

    if (formato === "excel") {
      const data = ordensFiltradas.map(o => {
        const total = calcularValorTotalOS(o);
        return {
          "OS": formatNumeroAno(o.numero, o.createdAt),
          "Unidade": o.clienteNome || "-",
          "Categoria": o.categoria || "-",
          "Valor": Number(total.toFixed(2)),
        };
      });
      data.push({ "OS": "" as any, "Unidade": `Nº de OS: ${ordensFiltradas.length}` as any, "Categoria": "Total Geral" as any, "Valor": Number(totalGeral.toFixed(2)) });
      const ws = (await getXLSX()).utils.json_to_sheet(data);
      ws["!cols"] = [{ wch: 14 }, { wch: 40 }, { wch: 30 }, { wch: 14 }];
      const wsCat = (await getXLSX()).utils.json_to_sheet(catList.map(c => ({ Categoria: c.nome, Valor: Number(c.valor.toFixed(2)), Percentual: `${c.pct.toFixed(2)}%` })));
      const wb = (await getXLSX()).utils.book_new();
      (await getXLSX()).utils.book_append_sheet(wb, ws, "Fechamento");
      (await getXLSX()).utils.book_append_sheet(wb, wsCat, "Por Categoria");
      const wsTipos = (await getXLSX()).utils.json_to_sheet([
        ...tiposOs.map(t => ({ "Tipo de O.S.": t.nome, Quantidade: t.qtd, Percentual: t.percentual / 100 })),
        { "Tipo de O.S.": "Total", Quantidade: ordensFiltradas.length, Percentual: ordensFiltradas.length ? 1 : 0 },
      ]);
      wsTipos["!cols"] = [{ wch: 40 }, { wch: 14 }, { wch: 16 }];
      for (let linha = 2; linha <= tiposOs.length + 2; linha++) {
        const celula = wsTipos[`C${linha}`];
        if (celula) celula.z = "0.00%";
      }
      (await getXLSX()).utils.book_append_sheet(wb, wsTipos, "Por Tipo de OS");
      (await getXLSX()).writeFile(wb, `${fileBaseFech}.xlsx`, { compression: true });
      toast.success("Excel gerado!");
      onOpenChange(false);
      return;
    }

    const doc = new (await getJsPDF())({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();

    // Capa
    if (empresa?.logoUrl) {
      const logo = await loadImg(empresa.logoUrl);
      if (logo) { try { doc.addImage(logo, "PNG", 14, 12, 40, 20); } catch {} }
    }
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(30, 30, 30);
    doc.text(clienteNome.toUpperCase(), pw / 2, 50, { align: "center" });
    doc.setFontSize(13); doc.setTextColor(80, 80, 80);
    doc.text(`RELATÓRIO DE FECHAMENTO - ${statusLabel}`, pw / 2, 60, { align: "center" });

    (await getAutoTable())(doc, {
      startY: 72,
      head: [["Data inicial", "Data final"]],
      body: [[dataIni, dataFimStr]],
      theme: "grid",
      styles: { halign: "center", fontSize: 11, cellPadding: 3 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255 },
      tableWidth: 120,
      margin: { left: (pw - 120) / 2 },
    });

    // Tabela principal
    doc.addPage();
    const rows = ordensFiltradas.map(o => {
      const total = calcularValorTotalOS(o);
      return [formatNumeroAno(o.numero, o.createdAt), o.clienteNome || "-", o.categoria || "-", fmtBRL(total)];
    });
    (await getAutoTable())(doc, {
      startY: 14,
      head: [["OS", "Unidade", "Categoria", "Valor"]],
      body: rows,
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 0: { cellWidth: 22 }, 3: { halign: "right", cellWidth: 30 } },
      foot: [
        [{ content: `Nº de OS: ${ordensFiltradas.length}`, colSpan: 2 }, "Total Geral", fmtBRL(totalGeral)],
      ],
      footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
    });

    // Gráfico por categoria
    if (catList.length > 0) {
      doc.addPage();
      doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(30, 30, 30);
      doc.text("Gráfico de serviço por categoria", pw / 2, 18, { align: "center" });
      const pie = drawPieChart(catList);
      doc.addImage(pie, "PNG", (pw - 100) / 2, 26, 100, 100);

      (await getAutoTable())(doc, {
        startY: 135,
        head: [["Categoria", "Valor", "Percentual"]],
        body: catList.map((c, i) => [
          { content: c.nome, styles: { fillColor: hexToRgb(PIE_COLORS[i % PIE_COLORS.length]), textColor: 255 } as any },
          fmtBRL(c.valor),
          `${c.pct.toFixed(2)}%`,
        ]),
        foot: [["Total", fmtBRL(totalGeral), "100,00%"]],
        styles: { fontSize: 10, cellPadding: 2.5 },
        headStyles: { fillColor: [30, 58, 107], textColor: 255 },
        footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
      });
    }

    adicionarGraficoTiposOs(doc, tiposOs, clienteNome, `Período: ${dataIni} a ${dataFimStr}`);
    addFooter(doc);
    await adicionarCapaELaminaOS(doc, capaInfo());
    doc.save(`${fileBaseFech}.pdf`);
    toast.success("PDF gerado!");
    onOpenChange(false);
  };

  const drawPieChartLabeled = (
    items: { nome: string; valor: number; pct: number }[],
    titulo: string,
    formatValor: (v: number) => string,
  ): string => {
    const W = 1100, H = 700;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    // Título
    ctx.fillStyle = "#111"; ctx.font = "bold 36px Helvetica"; ctx.textAlign = "center";
    ctx.fillText(titulo, W / 2, 50);
    // Pizza
    const cx = 320, cy = 400, r = 200;
    const total = items.reduce((s, c) => s + c.valor, 0) || 1;
    let acc = -Math.PI / 2;
    items.forEach((c, i) => {
      const ang = (c.valor / total) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, acc, acc + ang); ctx.closePath();
      ctx.fillStyle = PIE_COLORS[i % PIE_COLORS.length]; ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      // Linha-rótulo
      const mid = acc + ang / 2;
      const x1 = cx + Math.cos(mid) * r;
      const y1 = cy + Math.sin(mid) * r;
      const x2 = cx + Math.cos(mid) * (r + 30);
      const y2 = cy + Math.sin(mid) * (r + 30);
      ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.fillStyle = "#111"; ctx.font = "bold 14px Helvetica";
      ctx.textAlign = x2 >= cx ? "left" : "right"; ctx.textBaseline = "middle";
      ctx.fillText(c.nome, x2 + (x2 >= cx ? 4 : -4), y2);
      acc += ang;
    });
    // Legenda
    const lx = 700, ly = 280;
    ctx.strokeStyle = "#999"; ctx.lineWidth = 1;
    ctx.strokeRect(lx - 10, ly - 30, 360, items.length * 28 + 50);
    items.forEach((c, i) => {
      const y = ly + i * 28;
      ctx.fillStyle = PIE_COLORS[i % PIE_COLORS.length];
      ctx.fillRect(lx, y - 12, 18, 18);
      ctx.fillStyle = "#111"; ctx.font = "14px Helvetica";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(c.nome, lx + 26, y - 3);
      ctx.textAlign = "right";
      ctx.fillText(`${formatValor(c.valor)}   ${c.pct.toFixed(1)}%`, lx + 350, y - 3);
    });
    const yT = ly + items.length * 28;
    ctx.fillStyle = "#111"; ctx.font = "bold 14px Helvetica";
    ctx.textAlign = "left"; ctx.fillText("Total:", lx + 26, yT + 5);
    ctx.textAlign = "right"; ctx.fillText(`${formatValor(total)}   100.0%`, lx + 350, yT + 5);
    return canvas.toDataURL("image/png");
  };

  const exportarFechamentoCategoria = async (formato: "pdf" | "excel") => {
    const clienteNome = clienteSel !== "todos"
      ? (clientes.find(c => c.id === clienteSel)?.nome || "TODOS OS CLIENTES")
      : "TODOS OS CLIENTES";
    const dataIni = fmtData(intervalo.ini.toISOString());
    const dataFimStr = fmtData(intervalo.fim.toISOString());

    // Agrupar por categoria
    const catMap = new Map<string, OrdemServico[]>();
    ordensFiltradas.forEach(o => {
      const cat = (o.categoria || "SEM CATEGORIA").toUpperCase();
      const arr = catMap.get(cat) || [];
      arr.push(o);
      catMap.set(cat, arr);
    });
    const categorias = Array.from(catMap.entries())
      .map(([nome, list]) => {
        const valor = list.reduce((s, o) => s + totalOS(o).sco + totalOS(o).est, 0);
        const valorBdi = list.reduce((s, o) => s + totalOS(o).total, 0);
        return { nome, list, valor, valorBdi };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome));

    const totalGeral = categorias.reduce((s, c) => s + c.valor, 0);
    const totalGeralBdi = categorias.reduce((s, c) => s + c.valorBdi, 0);

    // Tipos de OS (subtipo)
    const tipoMap = new Map<string, number>();
    ordensFiltradas.forEach(o => {
      const t = (o.tipoOs?.descricao || o.tipoOs?.sigla || "—").toUpperCase();
      tipoMap.set(t, (tipoMap.get(t) || 0) + 1);
    });

    if (formato === "excel") {
      const linhas: any[] = [];
      categorias.forEach(c => {
        linhas.push({ "Nº OS": c.nome, "Tipo": "", "Setor": "", "Valor": "", "Valor com BDI": "" });
        c.list.forEach(o => {
          const { sco, est, total } = totalOS(o);
          linhas.push({
            "Nº OS": formatNumeroAno(o.numero, o.createdAt),
            "Tipo": o.tipoOs?.sigla || o.tipoOs?.descricao || "",
            "Setor": o.setorDescricao || o.localDescricao || "-",
            "Valor": Number((sco + est).toFixed(2)),
            "Valor com BDI": Number(total.toFixed(2)),
          });
        });
        linhas.push({ "Nº OS": "", "Tipo": "", "Setor": "TOTAL CATEGORIA", "Valor": Number(c.valor.toFixed(2)), "Valor com BDI": Number(c.valorBdi.toFixed(2)) });
      });
      linhas.push({ "Nº OS": "", "Tipo": "", "Setor": `TOTAL DE OS: ${ordensFiltradas.length}`, "Valor": Number(totalGeral.toFixed(2)), "Valor com BDI": Number(totalGeralBdi.toFixed(2)) });
      const ws = (await getXLSX()).utils.json_to_sheet(linhas);
      ws["!cols"] = [{ wch: 14 }, { wch: 10 }, { wch: 40 }, { wch: 14 }, { wch: 16 }];
      const wb = (await getXLSX()).utils.book_new();
      (await getXLSX()).utils.book_append_sheet(wb, ws, "Por Categoria");
      (await getXLSX()).writeFile(wb, `relatorio_fechamento_categoria.xlsx`, { compression: true });
      toast.success("Excel gerado!");
      onOpenChange(false);
      return;
    }

    const doc = new (await getJsPDF())({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();

    // ===== Capa =====
    if (empresa?.logoUrl) {
      const logo = await loadImg(empresa.logoUrl);
      if (logo) { try { doc.addImage(logo, "PNG", 14, 12, 50, 25); } catch {} }
    }
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(30, 30, 30);
    doc.text(clienteNome.toUpperCase(), pw / 2, 55, { align: "center" });
    doc.setFontSize(13); doc.setTextColor(80, 80, 80);
    doc.text("RELATÓRIO DE FECHAMENTO POR CATEGORIA", pw / 2, 64, { align: "center" });
    (await getAutoTable())(doc, {
      startY: 76,
      head: [["Data inicial", "Data final"]],
      body: [[dataIni, dataFimStr]],
      theme: "grid",
      styles: { halign: "center", fontSize: 11, cellPadding: 3 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255 },
      tableWidth: 120,
      margin: { left: (pw - 120) / 2 },
    });

    // ===== Tabela agrupada =====
    doc.addPage();
    const inicioTabela = addHeader(doc, "Fechamento por Categoria", `${clienteNome} — ${ordensFiltradas.length} OS Validadas`, `Período: ${dataIni} a ${dataFimStr}`);

    const body: any[] = [];
    categorias.forEach(c => {
      // Linha-cabeçalho da categoria (laranja)
      body.push([{
        content: c.nome,
        colSpan: 5,
        styles: { fillColor: [248, 180, 130], textColor: 30, fontStyle: "bold", fontSize: 10 },
      }]);
      c.list.forEach(o => {
        const { sco, est, total } = totalOS(o);
        body.push([
          formatNumeroAno(o.numero, o.createdAt),
          o.tipoOs?.sigla || (o.tipoOs?.descricao || "").charAt(0) || "-",
          o.setorDescricao || o.localDescricao || "-",
          { content: fmtBRL(sco + est), styles: { halign: "right" as const } },
          { content: fmtBRL(total), styles: { halign: "right" as const } },
        ]);
      });
      // Linha total da categoria (verde)
      body.push([
        { content: "TOTAL CATEGORIA --->>>", colSpan: 3, styles: { fillColor: [144, 238, 144], textColor: 30, fontStyle: "bold" as const, halign: "right" as const } },
        { content: fmtBRL(c.valor), styles: { fillColor: [144, 238, 144], textColor: 30, fontStyle: "bold" as const, halign: "right" as const } },
        { content: fmtBRL(c.valorBdi), styles: { fillColor: [144, 238, 144], textColor: 30, fontStyle: "bold" as const, halign: "right" as const } },
      ]);
    });

    (await getAutoTable())(doc, {
      startY: inicioTabela,
      head: [["Nº OS", "Tipo", "Setor", "Valor", "Valor com BDI"]],
      body,
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 12, halign: "center" },
        3: { cellWidth: 30, halign: "right" },
        4: { cellWidth: 32, halign: "right" },
      },
      didDrawPage: () => {
        addHeader(doc, "Fechamento por Categoria", `${clienteNome} — ${ordensFiltradas.length} OS Validadas`, `Período: ${dataIni} a ${dataFimStr}`);
      },
      margin: { top: inicioTabela },
    });

    // ===== Página de totais gerais =====
    doc.addPage();
    const inicioTotais = addHeader(doc, "Fechamento por Categoria", "Totais Gerais", `Período: ${dataIni} a ${dataFimStr}`);
    (await getAutoTable())(doc, {
      startY: Math.max(50, inicioTotais),
      body: [[
        { content: "TOTAL DE O.S. EXECUTADAS NO PERIODO --->>>", styles: { fontStyle: "bold" as const, halign: "right" as const } },
        { content: String(ordensFiltradas.length), styles: { fontStyle: "bold" as const, halign: "center" as const } },
      ]],
      theme: "grid",
      styles: { fontSize: 11, cellPadding: 3 },
      columnStyles: { 0: { cellWidth: 120 }, 1: { cellWidth: 30 } },
      margin: { left: (pw - 150) / 2 },
    });
    (await getAutoTable())(doc, {
      startY: (doc as any).lastAutoTable.finalY + 4,
      body: [[
        { content: "Valor Total", styles: { fillColor: [120, 230, 120], fontStyle: "bold" as const } },
        { content: fmtBRL(totalGeral), styles: { fillColor: [120, 230, 120], fontStyle: "bold" as const, halign: "right" as const } },
        { content: "Valor Total com BDI", styles: { fillColor: [120, 230, 120], fontStyle: "bold" as const } },
        { content: fmtBRL(totalGeralBdi), styles: { fillColor: [120, 230, 120], fontStyle: "bold" as const, halign: "right" as const } },
      ]],
      theme: "grid",
      styles: { fontSize: 11, cellPadding: 3 },
      columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 40 }, 2: { cellWidth: 45 }, 3: { cellWidth: 40 } },
      margin: { left: (pw - 165) / 2 },
    });

    // ===== Gráfico por categoria =====
    if (categorias.length > 0) {
      doc.addPage();
      const inicioGrafico = addHeader(doc, "Fechamento por Categoria", "Demanda de serviços por categoria", `Período: ${dataIni} a ${dataFimStr}`);
      const pieCats = categorias.map(c => ({ nome: c.nome, valor: c.valor, pct: totalGeral > 0 ? (c.valor / totalGeral) * 100 : 0 }));
      const img = drawPieChartLabeled(pieCats, "Demanda de serviços por categoria", fmtBRL);
      doc.addImage(img, "PNG", 14, inicioGrafico, pw - 28, 160);
    }

    // ===== Gráfico de tipos de OS =====
    if (tipoMap.size > 0) {
      doc.addPage();
      const inicioGrafico = addHeader(doc, "Fechamento por Categoria", "Tipos de OS", `Período: ${dataIni} a ${dataFimStr}`);
      const totalTipos = Array.from(tipoMap.values()).reduce((s, v) => s + v, 0) || 1;
      const tipoItems = Array.from(tipoMap.entries())
        .map(([nome, q]) => ({ nome, valor: q, pct: (q / totalTipos) * 100 }))
        .sort((a, b) => b.valor - a.valor);
      const img = drawPieChartLabeled(tipoItems, "Tipos de OS", (v) => String(v));
      doc.addImage(img, "PNG", 14, inicioGrafico, pw - 28, 160);
    }

    addFooter(doc);
    await adicionarCapaELaminaOS(doc, capaInfo());
    doc.save(`relatorio_fechamento_categoria.pdf`);
    toast.success("PDF gerado!");
    onOpenChange(false);
  };

  // ============ Ciclo de Vida — Solicitações de Serviço ============
  const findHistDate = (hist: { situacao: string; data: string }[] | undefined, pattern: RegExp): string | null => {
    if (!Array.isArray(hist)) return null;
    const found = hist.find(h => pattern.test((h.situacao || "").toLowerCase()));
    return found?.data || null;
  };
  const diffMs = (a?: string | null, b?: string | null): number | null => {
    if (!a || !b) return null;
    const ta = new Date(a).getTime();
    const tb = new Date(b).getTime();
    if (isNaN(ta) || isNaN(tb)) return null;
    return tb - ta;
  };
  const fmtHoraMin = (ms: number | null) => {
    if (ms == null || ms < 0) return "—";
    const totalMinutes = Math.round(ms / (1000 * 60));
    const horas = Math.floor(totalMinutes / 60);
    const minutos = totalMinutes % 60;
    return `${horas}h ${minutos.toString().padStart(2, "0")}m`;
  };
  const avg = (arr: (number | null)[]) => {
    const v = arr.filter((x): x is number => x != null);
    return v.length === 0 ? null : v.reduce((s, x) => s + x, 0) / v.length;
  };

  const ssFiltradas = useMemo(() => {
    const { ini, fim } = intervalo;
    const iniMs = new Date(ini).setHours(0, 0, 0, 0);
    const fimMs = new Date(fim).setHours(23, 59, 59, 999);
    return solicitacoes.filter(s => {
      const ref = s.createdAt ? new Date(s.createdAt).getTime() : 0;
      if (isNaN(ref) || ref < iniMs || ref > fimMs) return false;
      if (clienteSel !== "todos" && s.clienteId !== clienteSel) return false;
      return true;
    });
  }, [solicitacoes, intervalo, clienteSel]);

  const exportarCicloSS = async (formato: "pdf" | "excel") => {
    if (ssFiltradas.length === 0) {
      toast.error("Nenhuma SS encontrada no período/filtros selecionados.");
      return;
    }
    const dataIni = fmtData(intervalo.ini.toISOString());
    const dataFimStr = fmtData(intervalo.fim.toISOString());

    const linhas = ssFiltradas.map(s => {
      const dSol = s.dataHoraSolicitacao || s.createdAt;
      const dAprov = findHistDate(s.historico, /aprov/);
      const dConcl = findHistDate(s.historico, /conclu|final|valid|encerr/);
      const tSA = diffMs(dSol, dAprov);
      const tAC = diffMs(dAprov, dConcl);
      const tTot = diffMs(dSol, dConcl);
      return { s, dSol, dAprov, dConcl, tSA, tAC, tTot };
    });
    const mSA = avg(linhas.map(l => l.tSA));
    const mAC = avg(linhas.map(l => l.tAC));
    const mTot = avg(linhas.map(l => l.tTot));

    if (formato === "excel") {
      const data = linhas.map(({ s, dSol, dAprov, dConcl, tSA, tAC, tTot }) => ({
        "Nº SS": formatNumeroAno(s.numero, s.createdAt),
        "Cliente": s.clienteNome || "-",
        "Situação atual": s.situacao || "-",
        "Solicitação": fmtDataHora(dSol),
        "Aprovação": fmtDataHora(dAprov),
        "Conclusão": fmtDataHora(dConcl),
        "Solic → Aprov (h:min)": tSA == null ? "" : fmtHoraMin(tSA),
        "Aprov → Concl (h:min)": tAC == null ? "" : fmtHoraMin(tAC),
        "Total (h:min)": tTot == null ? "" : fmtHoraMin(tTot),
      }));
      data.push({
        "Nº SS": "" as any, "Cliente": "" as any, "Situação atual": "MÉDIA" as any,
        "Solicitação": "" as any, "Aprovação": "" as any, "Conclusão": "" as any,
        "Solic → Aprov (h:min)": (mSA == null ? "" : fmtHoraMin(mSA)) as any,
        "Aprov → Concl (h:min)": (mAC == null ? "" : fmtHoraMin(mAC)) as any,
        "Total (h:min)": (mTot == null ? "" : fmtHoraMin(mTot)) as any,
      });
      const ws = (await getXLSX()).utils.json_to_sheet(data);
      const wb = (await getXLSX()).utils.book_new();
      (await getXLSX()).utils.book_append_sheet(wb, ws, "Ciclo SS");
      (await getXLSX()).writeFile(wb, "ciclo_vida_solicitacoes.xlsx", { compression: true });
      toast.success("Excel gerado!");
      onOpenChange(false);
      return;
    }

    const doc = new (await getJsPDF())({ compress: true, orientation: "l", unit: "mm", format: "a4" });
    const inicioTabela = addHeader(doc, "Ciclo de Vida — Solicitações de Serviço", `${ssFiltradas.length} SS(s) no período`, `Período: ${dataIni} a ${dataFimStr}`);
    (await getAutoTable())(doc, {
      startY: inicioTabela,
      head: [["Nº SS", "Cliente", "Situação", "Solicitação", "Aprovação", "Conclusão", "Sol-Apr (h:min)", "Apr-Con (h:min)", "Total (h:min)"]],
      body: linhas.map(({ s, dSol, dAprov, dConcl, tSA, tAC, tTot }) => [
        formatNumeroAno(s.numero, s.createdAt),
        s.clienteNome || "-",
        s.situacao || "-",
        fmtDataHora(dSol),
        fmtDataHora(dAprov),
        fmtDataHora(dConcl),
        fmtHoraMin(tSA), fmtHoraMin(tAC), fmtHoraMin(tTot),
      ]),
      foot: [[
        { content: "MÉDIA", colSpan: 6, styles: { halign: "right" as const, fontStyle: "bold" as const } },
        fmtHoraMin(mSA), fmtHoraMin(mAC), fmtHoraMin(mTot),
      ]],
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    addFooter(doc);
    await adicionarCapaELaminaOS(doc, capaInfo());
    doc.save("ciclo_vida_solicitacoes.pdf");
    toast.success("PDF gerado!");
    onOpenChange(false);
  };

  // ============ Ciclo de Vida — Ordens de Serviço ============
  const exportarCicloOS = async (formato: "pdf" | "excel") => {
    // usa todas as OSs do período (sem restrição de situação)
    const { ini, fim } = intervalo;
    const iniMs = new Date(ini).setHours(0, 0, 0, 0);
    const fimMs = new Date(fim).setHours(23, 59, 59, 999);
    const osList = ordens.filter(o => {
      const ref = o.createdAt ? new Date(o.createdAt).getTime() : 0;
      if (isNaN(ref) || ref < iniMs || ref > fimMs) return false;
      if (clienteSel !== "todos" && o.clienteId !== clienteSel) return false;
      return true;
    });
    if (osList.length === 0) {
      toast.error("Nenhuma OS encontrada no período/filtros selecionados.");
      return;
    }
    const dataIni = fmtData(intervalo.ini.toISOString());
    const dataFimStr = fmtData(intervalo.fim.toISOString());

    const linhas = osList.map(o => {
      const dAbert = o.createdAt;
      const dExec = findHistDate(o.historico, /execu|andamento/);
      const dConf = findHistDate(o.historico, /valid|confirm|encerr/);
      const tAE = diffMs(dAbert, dExec);
      const tAV = diffMs(dAbert, dConf);
      return { o, dAbert, dExec, dConf, tAE, tAV };
    });
    const mAE = avg(linhas.map(l => l.tAE));
    const mAV = avg(linhas.map(l => l.tAV));

    if (formato === "excel") {
      const data = linhas.map(({ o, dAbert, dExec, dConf, tAE, tAV }) => ({
        "Nº OS": formatNumeroAno(o.numero, o.createdAt),
        "Cliente": o.clienteNome || "-",
        "Situação atual": o.situacao || "-",
        "Abertura": fmtDataHora(dAbert),
        "Em Execução": fmtDataHora(dExec),
        "Confirmada/Validada": fmtDataHora(dConf),
        "Aber → Exec (h:min)": tAE == null ? "" : fmtHoraMin(tAE),
        "Aber → Conf (h:min)": tAV == null ? "" : fmtHoraMin(tAV),
      }));
      data.push({
        "Nº OS": "" as any, "Cliente": "" as any, "Situação atual": "MÉDIA" as any,
        "Abertura": "" as any, "Em Execução": "" as any, "Confirmada/Validada": "" as any,
        "Aber → Exec (h:min)": (mAE == null ? "" : fmtHoraMin(mAE)) as any,
        "Aber → Conf (h:min)": (mAV == null ? "" : fmtHoraMin(mAV)) as any,
      });
      const ws = (await getXLSX()).utils.json_to_sheet(data);
      const wb = (await getXLSX()).utils.book_new();
      (await getXLSX()).utils.book_append_sheet(wb, ws, "Ciclo OS");
      (await getXLSX()).writeFile(wb, "ciclo_vida_ordens_servico.xlsx", { compression: true });
      toast.success("Excel gerado!");
      onOpenChange(false);
      return;
    }

    const doc = new (await getJsPDF())({ compress: true, orientation: "l", unit: "mm", format: "a4" });
    const inicioTabela = addHeader(doc, "Ciclo de Vida — Ordens de Serviço", `${osList.length} OS(s) no período`, `Período: ${dataIni} a ${dataFimStr}`);
    (await getAutoTable())(doc, {
      startY: inicioTabela,
      head: [["Nº OS", "Cliente", "Situação", "Abertura", "Execução", "Confirmação", "Ab-Ex (h:min)", "Ab-Cf (h:min)", "Total (h:min)"]],
      body: linhas.map(({ o, dAbert, dExec, dConf, tAE, tAV }) => [
        formatNumeroAno(o.numero, o.createdAt),
        o.clienteNome || "-",
        o.situacao || "-",
        fmtDataHora(dAbert),
        fmtDataHora(dExec),
        fmtDataHora(dConf),
        fmtHoraMin(tAE), fmtHoraMin(tAV), fmtHoraMin(tAV),
      ]),
      foot: [[
        { content: "MÉDIA", colSpan: 6, styles: { halign: "right" as const, fontStyle: "bold" as const } },
        fmtHoraMin(mAE), fmtHoraMin(mAV), fmtHoraMin(mAV),
      ]],
      styles: { fontSize: 7.5, cellPadding: 1.3 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    addFooter(doc);
    await adicionarCapaELaminaOS(doc, capaInfo());
    doc.save("ciclo_vida_ordens_servico.pdf");
    toast.success("PDF gerado!");
    onOpenChange(false);
  };

  const drawBarChart = (items: { nome: string; valor: number }[], titulo: string): string => {
    const W = 900, H = 520, padL = 70, padR = 30, padT = 70, padB = 130;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#111"; ctx.font = "bold 26px Helvetica"; ctx.textAlign = "center";
    ctx.fillText(titulo, W / 2, 40);
    const max = Math.max(1, ...items.map(i => i.valor));
    const chartW = W - padL - padR, chartH = H - padT - padB;
    ctx.strokeStyle = "#d1d5db"; ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const y = padT + chartH - (chartH * g) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = "#6b7280"; ctx.font = "16px Helvetica"; ctx.textAlign = "right";
      ctx.fillText(String(Math.round((max * g) / 4)), padL - 8, y + 5);
    }
    const bw = chartW / (items.length || 1);
    items.forEach((it, i) => {
      const h = (it.valor / max) * chartH;
      const x = padL + i * bw + bw * 0.2;
      const w = bw * 0.6;
      const y = padT + chartH - h;
      ctx.fillStyle = PIE_COLORS[i % PIE_COLORS.length];
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#111"; ctx.font = "bold 18px Helvetica"; ctx.textAlign = "center";
      ctx.fillText(String(it.valor), x + w / 2, y - 8);
      ctx.save();
      ctx.translate(x + w / 2, padT + chartH + 12);
      ctx.rotate(-Math.PI / 6);
      ctx.textAlign = "right"; ctx.font = "16px Helvetica"; ctx.fillStyle = "#374151";
      ctx.fillText(it.nome.length > 26 ? it.nome.slice(0, 25) + "…" : it.nome, 0, 0);
      ctx.restore();
    });
    return canvas.toDataURL("image/png");
  };

  const exportarFechamentoLocal = async (formato: "pdf" | "excel") => {
    const faturadasLoc = tipo === "fechamento_faturadas_local";
    const statusLabelLoc = faturadasLoc ? "FATURADAS" : "VALIDADAS";
    const fileBaseLoc = faturadasLoc ? "relatorio_fechamento_faturadas_por_local" : "relatorio_fechamento_por_local";
    const clienteNome = clienteSel !== "todos"
      ? (clientes.find(c => c.id === clienteSel)?.nome || "TODOS OS CLIENTES")
      : "TODOS OS CLIENTES";
    const dataIni = fmtData(intervalo.ini.toISOString());
    const dataFimStr = fmtData(intervalo.fim.toISOString());

    // Agrupa por local
    const locMap = new Map<string, OrdemServico[]>();
    ordensFiltradas.forEach(o => {
      const loc = o.localDescricao || "SEM LOCAL";
      if (!locMap.has(loc)) locMap.set(loc, []);
      locMap.get(loc)!.push(o);
    });
    const locais = Array.from(locMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const totalGeral = ordensFiltradas.reduce((s, o) => s + calcularValorTotalOS(o), 0);

    const categoriasFechamento = (list: OrdemServico[]) =>
      agruparPorCategoria(list, calcularValorTotalOS).sort((a, b) => b.valor - a.valor);

    const tiposDoLocal = (list: OrdemServico[]) => {
      const m = new Map<string, { qtd: number; valor: number }>();
      list.forEach(o => {
        const t = o.tipoOs?.descricao || "SEM TIPO";
        const cur = m.get(t) || { qtd: 0, valor: 0 };
        cur.qtd += 1; cur.valor += calcularValorTotalOS(o);
        m.set(t, cur);
      });
      return Array.from(m.entries())
        .map(([nome, v]) => ({ nome, ...v }))
        .sort((a, b) => b.qtd - a.qtd);
    };

    if (formato === "excel") {
      const wb = (await getXLSX()).utils.book_new();
      const geral: any[] = [];
      const resumo: any[] = [];
      locais.forEach(([loc, list]) => {
        list.forEach(o => geral.push({
          "Local": loc,
          "OS": formatNumeroAno(o.numero, o.createdAt),
          "Unidade": o.clienteNome || "-",
          "Tipo de OS": o.tipoOs?.descricao || "-",
          "Categoria": o.categoria || "-",
          "Valor": Number(calcularValorTotalOS(o).toFixed(2)),
        }));
        tiposDoLocal(list).forEach(t => resumo.push({
          "Local": loc, "Tipo de OS": t.nome, "Qtd": t.qtd, "Valor": Number(t.valor.toFixed(2)),
        }));
      });
      const ws = (await getXLSX()).utils.json_to_sheet(geral);
      ws["!cols"] = [{ wch: 30 }, { wch: 14 }, { wch: 34 }, { wch: 20 }, { wch: 26 }, { wch: 14 }];
      (await getXLSX()).utils.book_append_sheet(wb, ws, "Fechamento por Local");
      const wsR = (await getXLSX()).utils.json_to_sheet(resumo);
      wsR["!cols"] = [{ wch: 30 }, { wch: 24 }, { wch: 8 }, { wch: 14 }];
      (await getXLSX()).utils.book_append_sheet(wb, wsR, "Tipos por Local");
      if (faturadasLoc) {
        const XLSX = await getXLSX();
        const porCategoria = (list: OrdemServico[]) => categoriasFechamento(list).map(c => ({
          "Categoria": c.nome, "Qtd OS": c.qtd, "Valor com BDI": Number(c.valor.toFixed(2)),
        }));
        const wsC = XLSX.utils.json_to_sheet(porCategoria(ordensFiltradas));
        wsC["!cols"] = [{ wch: 55 }, { wch: 10 }, { wch: 20 }];
        XLSX.utils.book_append_sheet(wb, wsC, "Categorias Geral");
        const wsL = XLSX.utils.json_to_sheet(locais.flatMap(([loc, list]) => porCategoria(list).map(c => ({ Local: loc, ...c }))));
        wsL["!cols"] = [{ wch: 40 }, { wch: 55 }, { wch: 10 }, { wch: 20 }];
        XLSX.utils.book_append_sheet(wb, wsL, "Categorias por Local");
      }
      (await getXLSX()).writeFile(wb, `${fileBaseLoc}.xlsx`, { compression: true });
      toast.success("Excel gerado!");
      onOpenChange(false);
      return;
    }

    const doc = new (await getJsPDF())({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();

    const inserirCategoriasFechamento = async (list: OrdemServico[], local?: string) => {
      const categorias = categoriasFechamento(list);
      const total = categorias.reduce((s, c) => s + c.valor, 0);
      for (let inicio = 0; inicio < categorias.length; inicio += 8) {
        const bloco = categorias.slice(inicio, inicio + 8);
        doc.addPage();
        const y = addHeader(doc, local ? "Categorias por Local" : "Consolidado Geral por Categoria",
          `${local || clienteNome} — ${list.length} OS — Total com BDI: ${fmtBRL(total)}`,
          `Período: ${dataIni} a ${dataFimStr} | Categorias ${inicio + 1} a ${inicio + bloco.length} de ${categorias.length}`);
        (await getAutoTable())(doc, {
          startY: y,
          head: [["Categoria", "Qtd OS", "Valor com BDI", "% do valor"]],
          body: bloco.map(c => [c.nome, String(c.qtd), fmtBRL(c.valor), total !== 0 ? `${(c.valor * 100 / total).toFixed(2)}%` : "—"]),
          styles: { fontSize: 8, cellPadding: 2 },
          headStyles: { fillColor: [30, 58, 107], textColor: 255 },
          columnStyles: { 1: { halign: "center", cellWidth: 18 }, 2: { halign: "right", cellWidth: 35 }, 3: { halign: "right", cellWidth: 24 } },
        });
        let chartY = (doc as any).lastAutoTable.finalY + 12;
        doc.setFontSize(8); doc.setFont("helvetica", "normal");
        const rotulos = bloco.map(c => doc.splitTextToSize(c.nome, pw - 28) as string[]);
        const alturas = rotulos.map(linhas => linhas.length * 4 + 12);
        if (chartY + alturas.reduce((s, h) => s + h, 0) + 14 > doc.internal.pageSize.getHeight() - 18) {
          doc.addPage();
          chartY = addHeader(doc, "Valores por Categoria", local || "Consolidado Geral", "Valores com o BDI salvo em cada O.S.");
        }
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 30, 30);
        doc.text("Gráfico — Valor por categoria (R$, com BDI)", 14, chartY);
        const largura = pw - 70;
        const max = Math.max(1, ...categorias.map(c => Math.abs(c.valor)));
        let posY = chartY + 7;
        bloco.forEach((c, i) => {
          if (posY + alturas[i] > doc.internal.pageSize.getHeight() - 18) {
            doc.addPage();
            posY = addHeader(doc, "Valores por Categoria", local || "Consolidado Geral", "Continuação — valores com BDI");
          }
          doc.setFontSize(8); doc.setFont("helvetica", "normal");
          doc.setTextColor(30, 30, 30);
          doc.text(rotulos[i], 14, posY + 3);
          const barraY = posY + rotulos[i].length * 4 + 2;
          doc.setFillColor(...hexToRgb(PIE_COLORS[(inicio + i) % PIE_COLORS.length]));
          doc.rect(14, barraY, Math.abs(c.valor) / max * largura, 6, "F");
          doc.setTextColor(30, 30, 30);
          doc.text(fmtBRL(c.valor), pw - 14, barraY + 4, { align: "right" });
          posY += alturas[i];
        });
      }
    };

    if (empresa?.logoUrl) {
      const logo = await loadImg(empresa.logoUrl);
      if (logo) { try { doc.addImage(logo, "PNG", 14, 12, 40, 20); } catch {} }
    }
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(30, 30, 30);
    doc.text(clienteNome.toUpperCase(), pw / 2, 50, { align: "center" });
    doc.setFontSize(13); doc.setTextColor(80, 80, 80);
    doc.text(`RELATÓRIO DE FECHAMENTO - ${statusLabelLoc} POR LOCAL`, pw / 2, 60, { align: "center" });
    (await getAutoTable())(doc, {
      startY: 72,
      head: [["Data inicial", "Data final"]],
      body: [[dataIni, dataFimStr]],
      theme: "grid",
      styles: { halign: "center", fontSize: 11, cellPadding: 3 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255 },
      tableWidth: 120,
      margin: { left: (pw - 120) / 2 },
    });

    // Resumo geral por local
    doc.addPage();
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(30, 30, 30);
    doc.text("Resumo Geral por Local", pw / 2, 16, { align: "center" });
    (await getAutoTable())(doc, {
      startY: 22,
      head: [["Local", "Qtd OS", "Valor", "%"]],
      body: locais.map(([loc, list]) => {
        const v = list.reduce((s, o) => s + calcularValorTotalOS(o), 0);
        return [loc, String(list.length), fmtBRL(v), `${totalGeral > 0 ? ((v / totalGeral) * 100).toFixed(2) : "0,00"}%`];
      }),
      foot: [["TOTAL", String(ordensFiltradas.length), fmtBRL(totalGeral), "100,00%"]],
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 1: { halign: "center", cellWidth: 20 }, 2: { halign: "right", cellWidth: 34 }, 3: { halign: "right", cellWidth: 22 } },
    });

    // Uma seção por local
    for (const [loc, list] of locais) {
      const totalLocal = list.reduce((s, o) => s + calcularValorTotalOS(o), 0);
      doc.addPage();
      doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(30, 58, 107);
      doc.text(`Local: ${loc}`, 14, 16);
      doc.setTextColor(30, 30, 30);
      (await getAutoTable())(doc, {
        startY: 22,
        head: [["OS", "Unidade", "Tipo de OS", "Categoria", "Valor"]],
        body: list.map(o => [
          formatNumeroAno(o.numero, o.createdAt),
          o.clienteNome || "-",
          o.tipoOs?.descricao || "-",
          o.categoria || "-",
          fmtBRL(calcularValorTotalOS(o)),
        ]),
        foot: [[{ content: `Nº de OS: ${list.length}`, colSpan: 3 } as any, "Total do Local", fmtBRL(totalLocal)]],
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
        footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 247, 250] },
        columnStyles: { 0: { cellWidth: 22 }, 4: { halign: "right", cellWidth: 30 } },
      });

      // Resumo dos tipos de OS do local
      const tipos = tiposDoLocal(list);
      let y = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 40;
      const ph = doc.internal.pageSize.getHeight();
      if (y > ph - 60) { doc.addPage(); y = 18; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(11);
      doc.text(`Resumo dos Tipos de OS — ${loc}`, 14, y);
      (await getAutoTable())(doc, {
        startY: y + 4,
        head: [["Tipo de OS", "Qtd", "% Qtd", "Valor"]],
        body: tipos.map(t => [
          t.nome, String(t.qtd),
          `${((t.qtd / (list.length || 1)) * 100).toFixed(2)}%`,
          fmtBRL(t.valor),
        ]),
        foot: [["TOTAL", String(list.length), "100,00%", fmtBRL(totalLocal)]],
        styles: { fontSize: 9, cellPadding: 2 },
        headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
        footStyles: { fillColor: [230, 235, 245], textColor: 30, fontStyle: "bold" },
        columnStyles: { 1: { halign: "center", cellWidth: 20 }, 2: { halign: "right", cellWidth: 24 }, 3: { halign: "right", cellWidth: 34 } },
      });

      // Gráfico do local
      const chart = drawBarChart(tipos.map(t => ({ nome: t.nome, valor: t.qtd })), `Tipos de OS — ${loc}`);
      let y2 = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 40;
      const imgW = Math.min(pw - 28, 170);
      const imgH = (imgW * 520) / 900;
      if (y2 + imgH > ph - 18) { doc.addPage(); y2 = 18; }
      try { doc.addImage(chart, "PNG", (pw - imgW) / 2, y2, imgW, imgH); } catch {}
      if (faturadasLoc) await inserirCategoriasFechamento(list, loc);
    }

    if (faturadasLoc) await inserirCategoriasFechamento(ordensFiltradas);
    addFooter(doc);
    await adicionarCapaELaminaOS(doc, capaInfo());
    doc.save(`${fileBaseLoc}.pdf`);
    toast.success("PDF gerado!");
    onOpenChange(false);
  };

  const exportarAnaliticoAgrupado = async (formato: "pdf" | "excel") => {
    const porLocal = tipo === "analitico_local";
    const grupoDe = (o: OrdemServico) => porLocal ? (o.localDescricao || "SEM LOCAL") : (o.categoria || "SEM CATEGORIA");
    const servicoDe = (o: OrdemServico) => o.servico || "SEM SERVIÇO";
    const rotulo = porLocal ? "Local" : "Categoria";
    const titulo = porLocal ? "RELATÓRIO ANALÍTICO POR LOCAL" : "RELATÓRIO ANALÍTICO POR CATEGORIA DE SERVIÇO";
    const fileBase = porLocal ? "relatorio_analitico_por_local" : "relatorio_analitico_por_categoria";
    const mapa = new Map<string, OrdemServico[]>();
    ordensFiltradas.forEach(o => { const g = grupoDe(o); if (!mapa.has(g)) mapa.set(g, []); mapa.get(g)!.push(o); });
    const grupos = Array.from(mapa.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const totalGeral = ordensFiltradas.reduce((s, o) => s + totalOS(o).total, 0);
    const agruparCategorias = (list: OrdemServico[]) => agruparPorCategoria(list, o => totalOS(o).total);
    const linha = (o: OrdemServico) => [
      formatNumeroAno(o.numero, o.createdAt), o.clienteNome || "-",
      porLocal ? (o.categoria || "-") : (o.localDescricao || "-"),
      servicoDe(o), o.setorDescricao || "-", o.situacao || "-", fmtData(o.createdAt), fmtBRL(totalOS(o).total),
    ];
    const colunas = ["OS", "Cliente", porLocal ? "Categoria" : "Local", "Serviço", "Setor", "Situação", "Abertura", "Total"];

    if (formato === "excel") {
      const XLSX = await getXLSX();
      const wb = XLSX.utils.book_new();
      const det: any[] = [];
      const res: any[] = [];
      grupos.forEach(([g, list]) => {
        list.forEach(o => { const l = linha(o); det.push({ [rotulo]: g, OS: l[0], Cliente: l[1], [colunas[2]!]: l[2], "Serviço": l[3], Setor: l[4], "Situação": l[5], Abertura: l[6], Total: Number(totalOS(o).total.toFixed(2)) }); });
        if (porLocal) agruparCategorias(list).forEach(s => res.push({ Local: g, "Categoria": s.nome, Qtd: s.qtd, Valor: Number(s.valor.toFixed(2)) }));
        else res.push({ Categoria: g, Qtd: list.length, Valor: Number(list.reduce((s, o) => s + totalOS(o).total, 0).toFixed(2)) });
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(det), "Analítico");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(res), porLocal ? "Categorias por Local" : "Resumo por Categoria");
      if (porLocal) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(agruparCategorias(ordensFiltradas).map(s => ({ "Categoria": s.nome, Qtd: s.qtd, Valor: Number(s.valor.toFixed(2)) }))), "Consolidado");
      XLSX.writeFile(wb, `${fileBase}.xlsx`, { compression: true });
      toast.success("Excel gerado!");
      onOpenChange(false);
      return;
    }

    const autoTable = await getAutoTable();
    const doc = new (await getJsPDF())({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const estilo = {
      styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" as const },
      headStyles: { fillColor: [30, 58, 107] as [number, number, number], textColor: 255, fontStyle: "bold" as const },
      footStyles: { fillColor: [230, 235, 245] as [number, number, number], textColor: 30, fontStyle: "bold" as const },
      alternateRowStyles: { fillColor: [245, 247, 250] as [number, number, number] },
    };
    const inserirGrafico = (img: string) => {
      const imgW = Math.min(pw - 28, 170);
      const imgH = (imgW * 520) / 900;
      let y = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 30;
      if (y + imgH > ph - 18) { doc.addPage(); y = 18; }
      try { doc.addImage(img, "PNG", (pw - imgW) / 2, y, imgW, imgH); } catch {}
    };
    const inicioCabecalho = addHeader(doc, titulo, `Total: ${ordensFiltradas.length} OS(s) — ${fmtBRL(totalGeral)}`, filtrosLabel);
    const inicioTabela = porLocal
      ? desenharPizzaOsLocal(doc, percentuaisOsPorLocal(grupos), inicioCabecalho)
      : inicioCabecalho;
    autoTable(doc, {
      startY: inicioTabela,
      head: [[rotulo, "Qtd OS", "Valor", "%"]],
      body: grupos.map(([g, list]) => { const v = list.reduce((s, o) => s + totalOS(o).total, 0); return [g, String(list.length), fmtBRL(v), `${totalGeral > 0 ? ((v / totalGeral) * 100).toFixed(2) : "0.00"}%`]; }),
      foot: [["TOTAL", String(ordensFiltradas.length), fmtBRL(totalGeral), "100%"]],
      ...estilo,
      columnStyles: { 1: { halign: "center", cellWidth: 20 }, 2: { halign: "right", cellWidth: 34 }, 3: { halign: "right", cellWidth: 22 } },
    });
    if (!porLocal) inserirGrafico(drawBarChart(grupos.map(([g, l]) => ({ nome: g, valor: l.length })), "OS por Categoria de Serviço"));

    for (const [g, list] of grupos) {
      doc.addPage();
      doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(30, 58, 107);
      doc.text(`${rotulo}: ${g}`, 14, 16);
      doc.setTextColor(30, 30, 30);
      const tot = list.reduce((s, o) => s + totalOS(o).total, 0);
      autoTable(doc, {
        startY: 22, head: [colunas], body: list.map(linha),
        foot: [[{ content: `Nº de OS: ${list.length}`, colSpan: 7 } as any, fmtBRL(tot)]],
        ...estilo, columnStyles: { 7: { halign: "right" } },
      });
      if (porLocal) inserirGrafico(drawBarChart(agruparCategorias(list).map(s => ({ nome: s.nome, valor: s.qtd })), `Categorias — ${g}`));
    }

    if (porLocal) {
      doc.addPage();
      doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(30, 58, 107);
      doc.text("Consolidado de Categorias — Todos os Locais", pw / 2, 16, { align: "center" });
      doc.setTextColor(30, 30, 30);
      const cons = agruparCategorias(ordensFiltradas);
      autoTable(doc, {
        startY: 22, head: [["Categoria", "Qtd", "Valor"]],
        body: cons.map(s => [s.nome, String(s.qtd), fmtBRL(s.valor)]),
        foot: [["TOTAL", String(ordensFiltradas.length), fmtBRL(totalGeral)]],
        ...estilo, columnStyles: { 1: { halign: "center", cellWidth: 20 }, 2: { halign: "right", cellWidth: 34 } },
      });
      inserirGrafico(drawBarChart(cons.map(s => ({ nome: s.nome, valor: s.qtd })), "Categorias — Consolidado"));
    }
    addFooter(doc);
    doc.save(`${fileBase}.pdf`);
    toast.success("PDF gerado!");
    onOpenChange(false);
  };

  const exportarFotografico = async () => {
    const { gerarPdfRelatorioFotografico } = await import("@/lib/gerarPdfRelatorioFotografico");
    toast.info("Gerando relatório fotográfico...");
    try {
      const clienteSelecionado = clienteSel !== "todos" ? clientes.find(c => c.id === clienteSel) : undefined;
      const contrato = clienteSelecionado?.contratos?.[0];
      const formatarDataFiltro = (data: Date) => {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const dia = String(data.getDate()).padStart(2, "0");
        return `${ano}-${mes}-${dia}`;
      };
      await gerarPdfRelatorioFotografico({
        ordens: ordensFiltradas,
        clienteNome: clienteSelecionado?.nome || "",
        descricao: contrato?.descricao || (localSel !== "todos" ? localSel : "Ordens de Serviço"),
        numeroProcesso: contrato?.numeroProcesso || "",
        numeroContrato: contrato?.numero || "",
        periodoInicio: periodo === "personalizado" && dataInicio ? dataInicio : formatarDataFiltro(intervalo.ini),
        periodoFim: periodo === "personalizado" && dataFim ? dataFim : formatarDataFiltro(intervalo.fim),
        orientation: orientacao,
        fileName: "relatorio_fotografico_os",
      });
      toast.success("PDF gerado!");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar o relatório fotográfico.");
    }
  };

  const exportarMapeamento = async (formato: "pdf" | "excel") => {
    const { linhasMapeamentoEstrutura } = await import("@/lib/mapeamentoEstrutura");
    const alvo = clienteSel === "todos" ? clientes : clientes.filter(c => c.id === clienteSel);
    const linhas = linhasMapeamentoEstrutura(alvo);
    if (!linhas.length) { toast.error("Nenhum cliente encontrado."); return; }
    const fileBase = "mapeamento_estrutura";
    if (formato === "excel") {
      const XLSX = await getXLSX();
      const ws = XLSX.utils.json_to_sheet(linhas.map(l => ({ Cliente: l.cliente, Local: l.local, Pavimento: l.pavimento, Setor: l.setor })));
      ws["!cols"] = [{ wch: 45 }, { wch: 40 }, { wch: 25 }, { wch: 40 }];
      ws["!autofilter"] = { ref: `A1:D${linhas.length + 1}` };
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Mapeamento");
      XLSX.writeFile(wb, `${fileBase}.xlsx`, { compression: true });
      toast.success("Excel gerado!"); onOpenChange(false); return;
    }
    const autoTable = await getAutoTable();
    const doc = new (await getJsPDF())({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
    const nSet = linhas.filter(l => l.setor !== "—").length;
    const inicio = addHeader(doc, "MAPEAMENTO DE ESTRUTURA", `${alvo.length} cliente(s) — ${nSet} setor(es)`, clienteSel === "todos" ? "Todos os clientes" : (alvo[0]?.nome || ""));
    let ant: { cliente: string; local: string; pavimento: string } = { cliente: "", local: "", pavimento: "" };
    const body = linhas.map(l => {
      const novoC = l.cliente !== ant.cliente, novoL = novoC || l.local !== ant.local, novoP = novoL || l.pavimento !== ant.pavimento;
      ant = l;
      return [novoC ? l.cliente : "", novoL ? l.local : "", novoP ? l.pavimento : "", l.setor];
    });
    autoTable(doc, {
      startY: inicio, head: [["Cliente", "Local", "Pavimento", "Setor"]], body,
      styles: { fontSize: 8, cellPadding: 1.8, overflow: "linebreak" },
      headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
      columnStyles: { 0: { fontStyle: "bold", textColor: [30, 58, 107] }, 1: { fontStyle: "bold" } },
      didParseCell: (d: any) => { if (d.section === "body" && d.column.index === 0 && d.cell.raw) d.row.cells && Object.values(d.row.cells).forEach((c: any) => { c.styles.lineWidth = { top: 0.4 }; c.styles.lineColor = [30, 58, 107]; }); },
    });
    addFooter(doc);
    doc.save(`${fileBase}.pdf`);
    toast.success("PDF gerado!"); onOpenChange(false);
  };

  const exportar = async (formato: "pdf" | "excel") => {
    if (tipo === "estrutura_contagem" || tipo === "estrutura_pavimento") {
      const alvo = clienteSel === "todos" ? clientes : clientes.filter(c => c.id === clienteSel);
      if (!alvo.length) { toast.error("Nenhum cliente encontrado."); return; }
      try {
        const { criarPdfEstruturaContagem, criarExcelEstruturaContagem } = await import("@/lib/relatorioEstruturaContagem");
        const { criarPdfEstruturaPavimento, criarExcelEstruturaPavimento } = await import("@/lib/relatorioEstruturaPavimento");
        const porPavimento = tipo === "estrutura_pavimento";
        const nomeArquivo = porPavimento ? "estrutura_setores_por_pavimento" : "estrutura_contagem_setores";
        if (formato === "pdf") (porPavimento ? criarPdfEstruturaPavimento(alvo, orientacao) : criarPdfEstruturaContagem(alvo, orientacao)).save(`${nomeArquivo}.pdf`);
        else {
          const buffer = await (porPavimento ? criarExcelEstruturaPavimento(alvo) : criarExcelEstruturaContagem(alvo)).xlsx.writeBuffer();
          const url = URL.createObjectURL(new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
          const link = document.createElement("a"); link.href = url; link.download = `${nomeArquivo}.xlsx`; link.click();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
        }
        toast.success(formato === "pdf" ? "PDF gerado!" : "Excel gerado!"); onOpenChange(false);
      } catch { toast.error("Falha ao gerar o relatório de estrutura."); }
      return;
    }
    if (tipo === "mapeamento_estrutura") { await exportarMapeamento(formato); return; }
    if (tipo === "fotografico") {
      if (formato === "excel") { toast.error("O Relatório Fotográfico está disponível apenas em PDF."); return; }
      if (ordensFiltradas.length === 0) { toast.error("Nenhuma OS encontrada no período/filtros selecionados."); return; }
      await exportarFotografico();
      return;
    }
    if (tipo === "ciclo_ss") { await exportarCicloSS(formato); return; }
    if (tipo === "ciclo_os") { await exportarCicloOS(formato); return; }
    if (ordensFiltradas.length === 0) {
      toast.error("Nenhuma OS encontrada no período/filtros selecionados.");
      return;
    }
    if (tipo === "fechamento_local" || tipo === "fechamento_faturadas_local") {
      await exportarFechamentoLocal(formato);
      return;
    }
    if (tipo === "fechamento_validadas" || tipo === "fechamento_faturadas") {
      await exportarFechamentoValidadas(formato);
      return;
    }
    if (tipo === "analitico_categoria" || tipo === "analitico_local") {
      await exportarAnaliticoAgrupado(formato);
      return;
    }
    if (tipo === "fechamento_categoria") {
      await exportarFechamentoCategoria(formato);
      return;
    }
    const { titulo, columns, rows, orientation } = buildData();
    const fileBase = titulo.replace(/[^\w]+/g, "_").toLowerCase();

    if (formato === "pdf") {
      const doc = new (await getJsPDF())({ compress: true, orientation: orientacao, unit: "mm", format: "a4" });
      const inicioTabela = addHeader(doc, titulo, `Total: ${ordensFiltradas.length} OS(s)`, filtrosLabel);
      (await getAutoTable())(doc, {
        startY: inicioTabela,
        head: [columns],
        body: rows,
        styles: { fontSize: 7.5, cellPadding: 2, overflow: "linebreak" },
        headStyles: { fillColor: [30, 58, 107], textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 247, 250] },
      });
      addFooter(doc);
      try {
        await adicionarCapaELaminaOS(doc, capaInfo(), { obrigatoria: tipo.startsWith("materiais_") });
      } catch (erro) {
        toast.error(erro instanceof Error ? erro.message : "Não foi possível carregar a capa do relatório.");
        return;
      }
      doc.save(`${fileBase}.pdf`);
      toast.success("PDF gerado!");
    } else {
      const data = rows.map(r => {
        const o: Record<string, string> = {};
        columns.forEach((c, i) => { o[c] = r[i] || ""; });
        return o;
      });
      const ws = (await getXLSX()).utils.json_to_sheet(data);
      ws["!cols"] = columns.map(() => ({ wch: 20 }));
      const wb = (await getXLSX()).utils.book_new();
      (await getXLSX()).utils.book_append_sheet(wb, ws, titulo.substring(0, 31));
      (await getXLSX()).writeFile(wb, `${fileBase}.xlsx`, { compression: true });
      toast.success("Excel gerado!");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" /> Relatórios de Fechamento — Ordens de Serviço</DialogTitle>
          <DialogDescription>Gere relatórios semanais, quinzenais ou mensais em PDF ou Excel.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium mb-2 block">Período de Fechamento</Label>
            <RadioGroup value={periodo} onValueChange={(v) => setPeriodo(v as Periodo)} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PERIODOS.map(p => (
                <div key={p.value} className="flex items-start gap-2 border rounded-md p-2">
                  <RadioGroupItem value={p.value} id={`p-${p.value}`} className="mt-1" />
                  <Label htmlFor={`p-${p.value}`} className="font-normal cursor-pointer flex-1">
                    <div className="font-medium text-sm">{p.label}</div>
                    <div className="text-xs text-muted-foreground">{p.desc}</div>
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {periodo === "personalizado" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-sm">Data Início</Label>
                <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
              </div>
              <div>
                <Label className="text-sm">Data Fim</Label>
                <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} />
              </div>
            </div>
          )}

          <div>
            <Label className="text-sm font-medium mb-2 block">Tipo de Relatório</Label>
            <RadioGroup value={tipo} onValueChange={(v) => setTipo(v as TipoRelatorio)}>
              <Accordion type="single" collapsible defaultValue={GRUPOS_RELATORIOS.find(g => g.tipos.includes(tipo))?.value} className="border rounded-md px-3">
                {GRUPOS_RELATORIOS.map(grupo => (
                  <AccordionItem key={grupo.value} value={grupo.value} className="last:border-b-0">
                    <AccordionTrigger className="gap-2 text-sm hover:no-underline">
                      <span className="flex flex-wrap items-center gap-2 text-left">
                        <span>{grupo.label}</span>
                        <span className="text-xs font-normal text-muted-foreground">({grupo.tipos.length})</span>
                        {grupo.tipos.includes(tipo) && <span className="text-xs font-normal text-primary">Selecionado</span>}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-3 pb-1">
                        {TIPOS.filter(t => grupo.tipos.includes(t.value)).map(t => (
                          <div key={t.value} className="flex items-start gap-2">
                            <RadioGroupItem value={t.value} id={`t-${t.value}`} className="mt-1 shrink-0" />
                            <Label htmlFor={`t-${t.value}`} className="font-normal cursor-pointer flex-1 min-w-0">
                              <div className="font-medium text-sm">{t.label}</div>
                              <div className="text-xs text-muted-foreground">{t.desc}</div>
                            </Label>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </RadioGroup>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-sm">Cliente</Label>
              <TomadorSelect
                value={clienteSel === "todos" ? "" : clienteSel}
                onValueChange={id => setClienteSel(id || "todos")}
                options={clientes as TomadorBusca[]}
                todosLabel="Todos os clientes"
                label="Cliente"
              />
            </div>
            <div>
              <Label className="text-sm">Situação</Label>
              <Select value={STATUS_FIXO[tipo] ?? situacaoSel} onValueChange={setSituacaoSel} disabled={!!STATUS_FIXO[tipo]}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {situacoesUnicas.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  {!!STATUS_FIXO[tipo] && !situacoesUnicas.includes(STATUS_FIXO[tipo]!) && <SelectItem value={STATUS_FIXO[tipo]!}>{STATUS_FIXO[tipo]}</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label className="text-sm">Local</Label>
              <Select value={localSel} onValueChange={setLocalSel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os locais</SelectItem>
                  {locaisUnicos.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium mb-2 block">Orientação da Impressão (PDF)</Label>
            <RadioGroup value={orientacao} onValueChange={(v) => setOrientacao(v as "p" | "l")} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center gap-2 border rounded-md p-2">
                <RadioGroupItem value="p" id="ori-p" />
                <Label htmlFor="ori-p" className="font-normal cursor-pointer flex-1 text-sm">Retrato</Label>
              </div>
              <div className="flex items-center gap-2 border rounded-md p-2">
                <RadioGroupItem value="l" id="ori-l" />
                <Label htmlFor="ori-l" className="font-normal cursor-pointer flex-1 text-sm">Paisagem</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="text-xs text-muted-foreground bg-muted/40 rounded-md p-2">
            <strong>{tipo === "ciclo_ss" ? ssFiltradas.length : ordensFiltradas.length}</strong>{" "}
            {tipo === "ciclo_ss" ? "SS(s)" : "OS(s)"} no período — {filtrosLabel}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="outline" onClick={() => exportar("excel")} className="gap-2">
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </Button>
          <Button onClick={() => exportar("pdf")} className="gap-2">
            <FileText className="h-4 w-4" /> PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
