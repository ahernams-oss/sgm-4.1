import type { ConfigMaoObra, ApontamentoMaoObra } from './maoObra';
import { horasContratadas, horasPorPosto, centavos } from './maoObra';
import { itemCatalogoRelatorio, type FechamentoMaoObra } from './maoObraRelatorio';

export type Celula = string | number;
export interface TotalRelatorio { rotulo: string; valor: number; moeda?: boolean; tipo?: 'subtotal' | 'geral' | 'destaque' }
export interface TabelaRelatorio { titulo: string; colunas: string[]; moeda?: number[]; linhas: Celula[][]; totais?: TotalRelatorio[] }
export interface RelatorioAba { aba: string; tabelas: TabelaRelatorio[] }
export interface CabecalhoRelatorio { cliente: string; contrato: string; competencia: string }

const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
/** Período civil da competência (AAAA-MM-01), usado no cabeçalho como no modelo. */
export function periodoCompetencia(competencia: string) {
  const [a, m] = competencia.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${String(1).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a} A ${ultimo}/${String(m).padStart(2, '0')}/${a}`;
}
const custoUnitario = (c: ConfigMaoObra, valorHora: number) => centavos(valorHora * (1 + c.bdi / 100));

export function relatorioConfiguracao(c: ConfigMaoObra): RelatorioAba {
  const linhas = c.postos.map((p, i) => { const unit = custoUnitario(c, p.valorHora); return [i + 1, p.codigo, p.descricao || p.funcao, p.tabela, p.quantidade, 'h', horasPorPosto(p), horasContratadas(p), unit, centavos(unit * horasContratadas(p))]; });
  const total = centavos(linhas.reduce((s, l) => s + Number(l[9]), 0));
  return { aba: 'Configuração e postos', tabelas: [{ titulo: 'MÃO DE OBRA — CONFIGURAÇÃO E POSTOS', colunas: ['Item', 'Código', 'Função', 'Tabela', 'Postos', 'Unidade', 'Horas/posto', 'Quant', 'Custo Unitário', 'Custo Total'], moeda: [8, 9], linhas, totais: [
    { rotulo: `Total de Mão de Obra - ${c.baseHoras === 'mensal' ? 'Mensal' : 'Vigência'}`, valor: total, moeda: true, tipo: 'subtotal' },
    ...(c.modalidade === 'fixa' ? [{ rotulo: 'Parcela mensal fixa (com BDI)', valor: centavos(c.parcela * (1 + c.bdi / 100)), moeda: true, tipo: 'subtotal' as const }] : []),
    { rotulo: `BDI aplicado (%)`, valor: c.bdi, tipo: 'subtotal' },
  ] }] };
}

export function relatorioMedicao(c: ConfigMaoObra, apontamentos: ApontamentoMaoObra[], valorMes: number): RelatorioAba {
  const linhas = apontamentos.map((a, i) => { const it = itemCatalogoRelatorio(c, { id: a.postoId }); return [i + 1, it.codigo, it.descricao, a.localNome, dataBr(a.data), a.horas]; });
  const sint = c.postos.map((p, i) => { const h = apontamentos.filter(a => a.postoId === p.id).reduce((s, a) => s + a.horas, 0); const unit = custoUnitario(c, p.valorHora); return [i + 1, p.codigo, p.descricao || p.funcao, 'h', h, unit, centavos(h * unit)]; });
  const horas = apontamentos.reduce((s, a) => s + a.horas, 0);
  return { aba: 'Medição mensal', tabelas: [
    { titulo: 'MÃO DE OBRA SINTÉTICA — MEDIÇÃO DO MÊS', colunas: ['Item', 'Código', 'Função', 'Unidade', 'Quant', 'Custo Unitário', 'Custo Total'], moeda: [5, 6], linhas: sint, totais: [
      { rotulo: 'Total de horas do mês', valor: horas, tipo: 'subtotal' },
      { rotulo: c.modalidade === 'fixa' ? 'Total de Mão de Obra - Mensal (parcela fixa)' : 'Total de Mão de Obra - Mensal', valor: valorMes, moeda: true, tipo: 'geral' }] },
    { titulo: 'APONTAMENTOS', colunas: ['Item', 'Código', 'Função', 'Local', 'Data', 'Horas'], linhas, totais: [{ rotulo: 'Total de horas apontadas', valor: horas, tipo: 'subtotal' }] },
  ] };
}

export function relatorioSaldo(c: ConfigMaoObra, saldos: NonNullable<FechamentoMaoObra['saldos']>): RelatorioAba {
  const linhas = saldos.map((s, i) => { const it = itemCatalogoRelatorio(c, s); return [i + 1, it.codigo, it.descricao, 'h', s.contratadas, s.mes, s.acumuladas, s.saldo]; });
  const soma = (k: 'contratadas' | 'mes' | 'acumuladas' | 'saldo') => saldos.reduce((t, s) => t + s[k], 0);
  return { aba: 'Saldo de horas', tabelas: [{ titulo: `SALDO DE HORAS — BASE ${c.baseHoras === 'mensal' ? 'MENSAL' : 'VIGÊNCIA'}`, colunas: ['Item', 'Código', 'Função', 'Unidade', 'Contratadas', 'Utilizadas no mês', 'Acumuladas', 'Saldo'], linhas, totais: [
    { rotulo: 'Total de horas contratadas', valor: soma('contratadas'), tipo: 'subtotal' },
    { rotulo: 'Total utilizado no mês', valor: soma('mes'), tipo: 'subtotal' },
    { rotulo: 'Total acumulado', valor: soma('acumuladas'), tipo: 'subtotal' },
    { rotulo: 'SALDO GERAL DE HORAS', valor: soma('saldo'), tipo: 'geral' }] }] };
}

export function relatorioFechamento(s: FechamentoMaoObra, competencia: string): RelatorioAba {
  const c = s.configuracao;
  const linhas = c.postos.map((p, i) => { const unit = custoUnitario(c, p.valorHora); return [i + 1, p.codigo, p.descricao || p.funcao, p.quantidade, 'h', horasContratadas(p), unit, centavos(unit * horasContratadas(p))]; });
  const contratado = centavos(linhas.reduce((t, l) => t + Number(l[7]), 0));
  return { aba: 'Fechamento e versões', tabelas: [
    { titulo: 'MÃO DE OBRA SINTÉTICA', colunas: ['Item', 'Código', 'Função', 'Postos', 'Unidade', 'Quant', 'Custo Unitário', 'Custo Total'], moeda: [6, 7], linhas, totais: [
      { rotulo: `Total de Mão de Obra - ${c.baseHoras === 'mensal' ? 'Contratado no mês' : 'Vigência'}`, valor: contratado, moeda: true, tipo: 'subtotal' },
      { rotulo: 'Total de Mão de Obra - Mensal', valor: s.valorMaoObra, moeda: true, tipo: 'subtotal' },
      { rotulo: 'Total de Material', valor: s.valorOs, moeda: true, tipo: 'subtotal' },
      { rotulo: `TOTAL GERAL - PERÍODO ${periodoCompetencia(competencia)}`, valor: s.total, moeda: true, tipo: 'geral' }] },
    { titulo: 'FATURAMENTO — O.S. EXTRAS', colunas: ['O.S.', 'Local', 'Valor material'], moeda: [2], linhas: s.ordens.map(o => [o.numero, o.local, o.valor]), totais: [{ rotulo: 'Total material', valor: s.valorOs, moeda: true, tipo: 'destaque' }] },
  ] };
}

const ACOES: Record<string, string> = { configurar: 'Configuração salva', salvar: 'Medição salva', enviar: 'Enviada para aprovação', aprovar: 'Medição aprovada', reabrir: 'Medição reaberta', fechar: 'Fechamento gerado' };
export function relatorioHistorico(h: { acao: string; usuario_nome: string; justificativa: string; created_at: string }[]): RelatorioAba {
  return { aba: 'Histórico', tabelas: [{ titulo: 'HISTÓRICO DE AÇÕES', colunas: ['Item', 'Data/hora', 'Ação', 'Usuário', 'Justificativa'], linhas: h.map((x, i) => [i + 1, new Date(x.created_at).toLocaleString('pt-BR'), ACOES[x.acao] ?? x.acao, x.usuario_nome, x.justificativa || '—']), totais: [{ rotulo: 'Total de registros', valor: h.length, tipo: 'subtotal' }] }] };
}

const fmt = (v: Celula, moeda: boolean) => typeof v === 'number' ? (moeda ? `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })) : v;

async function carregarLogo(): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  return new Promise(ok => { const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.getContext('2d')?.drawImage(img, 0, 0); ok(cv.toDataURL('image/png')); }; img.onerror = () => ok(null); img.src = '/Logo_Lasant.png'; });
}

const PROPONENTE = 'PROPONENTE: LASANT CONSTRUÇÕES LTDA-ME';
const titulosCab = (r: RelatorioAba, h: CabecalhoRelatorio) => ['PLANILHA DE COMPOSIÇÃO DE CUSTOS DE MÃO DE OBRA', `${r.aba.toUpperCase()} — CONTRATO ${h.contrato}`, h.cliente.toUpperCase(), `PERÍODO ${periodoCompetencia(h.competencia)}`];

/** PDF paisagem e Excel no formato da planilha de composição de custos (cabeçalho com logo, grade e totais destacados). */
export async function gerarRelatorioAba(r: RelatorioAba, h: CabecalhoRelatorio) {
  const [{ jsPDF }, { default: autoTable }, ExcelJS, logo] = await Promise.all([import('jspdf'), import('jspdf-autotable'), import('exceljs'), carregarLogo()]);
  const doc = new jsPDF({ orientation: 'landscape' }); const W = doc.internal.pageSize.getWidth();
  doc.setLineWidth(0.3); doc.rect(14, 12, W - 28, 24);
  if (logo) doc.addImage(logo, 'PNG', 18, 15, 32, 18);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
  titulosCab(r, h).forEach((t, i) => doc.text(t, W / 2, 18 + i * 4.6, { align: 'center' }));
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(PROPONENTE, 14, 40);
  let y = 43;
  const grade = { lineColor: [0, 0, 0] as [number, number, number], lineWidth: 0.2 };
  for (const t of r.tabelas) {
    const n = t.colunas.length; const moeda = new Set(t.moeda ?? []);
    const corpo: any[] = t.linhas.map(l => l.map((v, i) => ({ content: fmt(v, moeda.has(i)), styles: { halign: moeda.has(i) ? 'right' : i === 2 ? 'left' : 'center' } })));
    if (!t.linhas.length) corpo.push([{ content: 'Nenhum registro.', colSpan: n, styles: { halign: 'center', fontStyle: 'italic' } }]);
    (t.totais ?? []).forEach(tt => { const fill = tt.tipo === 'geral' ? [252, 228, 214] : tt.tipo === 'destaque' ? [255, 255, 0] : [242, 242, 242];
      corpo.push([{ content: tt.rotulo, colSpan: n - 1, styles: { halign: 'center', fontStyle: 'bold', fillColor: fill } }, { content: fmt(tt.valor, !!tt.moeda), styles: { halign: 'right', fontStyle: 'bold', fillColor: fill } }]); });
    autoTable(doc, { startY: y, margin: { left: 14, right: 14 }, theme: 'grid', head: [[{ content: t.titulo, colSpan: n, styles: { halign: 'center' } }], t.colunas], body: corpo,
      styles: { fontSize: 7, cellPadding: 2, valign: 'middle', textColor: [0, 0, 0], ...grade }, headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', ...grade } });
    y = (doc as any).lastAutoTable.finalY + 8;
  }
  const pags = doc.getNumberOfPages(); for (let i = 1; i <= pags; i++) { doc.setPage(i); doc.setFontSize(7); doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} — Página ${i}/${pags}`, W - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' }); }

  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(r.aba.slice(0, 31));
  const largura = Math.max(...r.tabelas.map(t => t.colunas.length));
  const borda = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } } as const;
  const mesclar = (linha: number, ini: number, fim: number) => { if (fim > ini) ws.mergeCells(linha, ini, linha, fim); };
  titulosCab(r, h).forEach(t => { const row = ws.addRow([t]); mesclar(row.number, 1, largura); row.getCell(1).alignment = { horizontal: 'center' }; row.font = { bold: true, name: 'Arial', size: 10 }; });
  ws.addRow([PROPONENTE]).font = { name: 'Arial', size: 9 }; ws.addRow([]);
  for (const t of r.tabelas) {
    const n = t.colunas.length; const moeda = new Set(t.moeda ?? []);
    const tit = ws.addRow([t.titulo]); mesclar(tit.number, 1, n); tit.getCell(1).alignment = { horizontal: 'center' }; tit.font = { bold: true, name: 'Arial' }; for (let i = 1; i <= n; i++) tit.getCell(i).border = borda;
    const cab = ws.addRow(t.colunas); cab.font = { bold: true, name: 'Arial' }; cab.eachCell(cl => { cl.border = borda; cl.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    const ini = ws.rowCount + 1;
    t.linhas.forEach(l => { const row = ws.addRow(l); row.font = { name: 'Arial' }; for (let i = 1; i <= n; i++) { const cl = row.getCell(i); cl.border = borda; cl.alignment = { vertical: 'middle', wrapText: true, horizontal: moeda.has(i - 1) ? 'right' : i === 3 ? 'left' : 'center' }; if (moeda.has(i - 1)) cl.numFmt = '"R$" #,##0.00'; } });
    const fim = ws.rowCount; const ultima = String.fromCharCode(64 + n);
    (t.totais ?? []).forEach((tt, k) => { const row = ws.addRow([tt.rotulo]); mesclar(row.number, 1, n - 1);
      const cl = row.getCell(n); const somaUltimaColuna = k === 0 && tt.moeda && moeda.has(n - 1) && t.linhas.length > 0 && Math.abs(t.linhas.reduce((s, l) => s + Number(l[n - 1]), 0) - tt.valor) < 0.01;
      cl.value = somaUltimaColuna ? { formula: `SUM(${ultima}${ini}:${ultima}${fim})`, result: tt.valor } : tt.valor; if (tt.moeda) cl.numFmt = '"R$" #,##0.00';
      const cor = tt.tipo === 'geral' ? 'FFFCE4D6' : tt.tipo === 'destaque' ? 'FFFFFF00' : 'FFF2F2F2';
      for (let i = 1; i <= n; i++) { const c = row.getCell(i); c.border = borda; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cor } }; }
      row.getCell(1).alignment = { horizontal: 'center' }; row.font = { bold: true, name: 'Arial' }; });
    ws.addRow([]);
  }
  for (let i = 1; i <= largura; i++) ws.getColumn(i).width = i === 1 ? 8 : i === 3 ? 48 : 18;
  const bytes = await wb.xlsx.writeBuffer();
  return { pdf: doc.output('blob'), excel: new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) };
}
