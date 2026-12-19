import { useMemo, useState } from "react";
import { Activity, AlertTriangle, BarChart3, CalendarClock, CheckCircle2, ChevronRight, Download, FileSpreadsheet, FileText, Loader2, RefreshCw, Search, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { baixarDashboardPlm, gerarExcelDashboardPlm, gerarPdfDashboardPlm } from "@/lib/exportDashboardPlm";
import DashboardPdfButton from "@/components/dashboard/DashboardPdfButton";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usePlanosManutencao, type PlanoAtividade, type PlanoExecucao, type PlanoManutencao } from "@/contexts/PlanosManutencaoContext";
import { useClientes } from "@/contexts/ClientesContext";
import type { TomadorBusca } from "@/lib/buscaTomador";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import { resumirDashboardPlm, situacaoAtividadePlm } from "@/lib/dashboardPlm";
import { buscarPlm, dataPlmHoje, exibirDataPlm } from "@/lib/plmSmart";

type Props = { planos: PlanoManutencao[]; atividades: PlanoAtividade[]; execucoes: PlanoExecucao[]; clientes: TomadorBusca[]; loading: boolean; refresh: () => Promise<void> };

export default function DashboardPlm() {
  const dados = usePlanosManutencao();
  const { clientes } = useClientes();
  return <DashboardPlmContent {...dados} clientes={clientes.filter(c => c.tipo === "Cliente")} />;
}

export function DashboardPlmContent({ planos, atividades, execucoes, clientes, loading, refresh }: Props) {
  const [cliente, setCliente] = useState("");
  const [planoId, setPlanoId] = useState("");
  const [status, setStatus] = useState("todos");
  const [busca, setBusca] = useState("");
  const [hoje, setHoje] = useState(dataPlmHoje);
  const [inicio, setInicio] = useState(() => `${dataPlmHoje().slice(0, 4)}-01-01`);
  const [fim, setFim] = useState(dataPlmHoje);
  const [tab, setTab] = useState("atividades");
  const [situacao, setSituacao] = useState("todas");
  const [page, setPage] = useState(1);
  const [detailPage, setDetailPage] = useState(1);
  const [atualizando, setAtualizando] = useState(false);
  const [exportando, setExportando] = useState<"pdf" | "excel" | null>(null);
  const [arquivo, setArquivo] = useState<{ blob: Blob; nome: string } | null>(null);
  const idsClientes = useMemo(() => new Set(clientes.map(c => c.id)), [clientes]);
  const disponiveis = useMemo(() => planos.filter(p => idsClientes.has(p.cliente_id) && (!cliente || p.cliente_id === cliente) &&
    (status === "todos" || p.status === status) && buscarPlm(`${p.titulo} ${p.cliente_nome} ${p.contrato}`, busca)), [planos, idsClientes, cliente, status, busca]);
  const visiveis = disponiveis.filter(p => !planoId || p.id === planoId);
  const periodoInvalido = Boolean(inicio && fim && inicio > fim);
  const resumo = useMemo(() => resumirDashboardPlm(visiveis, atividades, periodoInvalido ? [] : execucoes, hoje, inicio, fim), [visiveis, atividades, execucoes, hoje, inicio, fim, periodoInvalido]);
  const plano = visiveis.find(p => p.id === planoId);
  const atividadesDetalhe = resumo.atividades.filter(a => situacao === "todas" || situacaoAtividadePlm(a, hoje) === situacao)
    .sort((a, b) => Number(situacaoAtividadePlm(b, hoje) === "Atrasada") - Number(situacaoAtividadePlm(a, hoje) === "Atrasada") || (a.proxima_execucao || "9999").localeCompare(b.proxima_execucao || "9999"));
  const historico = [...resumo.execucoes].sort((a, b) => b.data_execucao.localeCompare(a.data_execucao));
  const nomesAtividades = new Map(atividades.filter(a => visiveis.some(p => p.id === a.plano_id)).map(a => [a.id, a.descricao]));
  const indicadores = [
    { nome: "Planos", valor: visiveis.length, detalhe: `${resumo.ativos} ativos`, icon: Wrench, cor: "text-primary" },
    { nome: "Atividades", valor: resumo.atividades.length, detalhe: "Nos planos selecionados", icon: Activity, cor: "text-primary" },
    { nome: "Atrasadas", valor: resumo.atrasadas.length, detalhe: "Situação atual", icon: AlertTriangle, cor: "text-destructive" },
    { nome: "Próximas • 7 dias", valor: resumo.proximas.length, detalhe: "Inclui o dia de hoje", icon: CalendarClock, cor: "text-chart-2" },
    { nome: "Execuções", valor: periodoInvalido ? "—" : resumo.execucoes.length, detalhe: "No período selecionado", icon: CheckCircle2, cor: "text-success" },
    { nome: "Conformidade média", valor: resumo.conformidade === null ? "—" : `${resumo.conformidade.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`, detalhe: "Das execuções no período", icon: BarChart3, cor: "text-success" },
  ];
  const reset = () => { setPage(1); setDetailPage(1); };
  const exportar = async (formato: "pdf" | "excel") => {
    if (loading || periodoInvalido || exportando || !visiveis.length) return;
    setExportando(formato);
    try {
      const dados = { planos: visiveis, resumo, hoje, filtros: [
        `Cliente: ${clientes.find(c => c.id === cliente)?.nome || "Todos os clientes"}`,
        `Plano: ${plano?.titulo || "Todos os planos"} | Status: ${status === "todos" ? "Todos" : status}`,
        `Busca: ${busca || "—"} | Execuções: ${inicio ? exibirDataPlm(inicio) : "Sem início"} a ${fim ? exibirDataPlm(fim) : "Sem fim"}`,
        `Atividades: posição atual em ${exibirDataPlm(hoje)}. Exportação completa dos planos filtrados, sem limitar à página da grade.`,
      ] };
      const blob = formato === "pdf" ? await gerarPdfDashboardPlm(dados) : await gerarExcelDashboardPlm(dados);
      setArquivo({ blob, nome: `Dashboard_PLM_${hoje}.${formato === "pdf" ? "pdf" : "xlsx"}` });
    } catch { toast.error("Não foi possível preparar o relatório. Tente novamente."); }
    finally { setExportando(null); }
  };
  return <div className="mx-auto max-w-screen-2xl space-y-6 p-4 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><BarChart3 className="h-7 w-7 shrink-0 text-primary" /><h1 className="font-serif text-2xl font-bold">Dashboard PLM</h1></div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" disabled={loading || periodoInvalido || Boolean(exportando) || !visiveis.length} onClick={() => void exportar("pdf")}>{exportando === "pdf" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}PDF</Button>
        <Button variant="outline" size="sm" disabled={loading || periodoInvalido || Boolean(exportando) || !visiveis.length} onClick={() => void exportar("excel")}>{exportando === "excel" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-2 h-4 w-4" />}Excel</Button>
        <DashboardPdfButton title="Dashboard PLM" variant="outline" className="gap-2" />
        <Button variant="outline" size="icon" title="Atualizar dashboard" aria-label="Atualizar dashboard" disabled={loading || atualizando} onClick={async () => { setAtualizando(true); try { await refresh(); setHoje(dataPlmHoje()); } finally { setAtualizando(false); } }}><RefreshCw className={`h-4 w-4 ${loading || atualizando ? "animate-spin" : ""}`} /></Button>
      </div>
    </header>
    <section className="space-y-4 border-b border-border pb-5" aria-label="Filtros do dashboard">
      <div className="max-w-3xl space-y-1"><Label>Cliente</Label><TomadorSelect label="Cliente do dashboard PLM" value={cliente} onValueChange={v => { setCliente(v); setPlanoId(""); reset(); }} options={clientes} todosLabel="Todos os clientes" /></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="space-y-1"><Label>Plano de manutenção</Label><Select value={planoId || "todos"} onValueChange={v => { setPlanoId(v === "todos" ? "" : v); reset(); }}><SelectTrigger aria-label="Plano de manutenção" className="h-auto min-h-10 whitespace-normal text-left"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todos os planos</SelectItem>{disponiveis.map(p => <SelectItem key={p.id} value={p.id}>{p.titulo}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Status do plano</Label><Select value={status} onValueChange={v => { setStatus(v); setPlanoId(""); reset(); }}><SelectTrigger aria-label="Status do plano"><SelectValue /></SelectTrigger><SelectContent>{["todos", "Ativo", "Suspenso", "Encerrado"].map(s => <SelectItem key={s} value={s}>{s === "todos" ? "Todos os status" : s}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label htmlFor="busca-plm">Busca</Label><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="busca-plm" value={busca} onChange={e => { setBusca(e.target.value); setPlanoId(""); reset(); }} className="pl-9" placeholder="Plano, cliente ou contrato" /></div></div>
      </div>
      <fieldset className="flex flex-wrap items-end gap-3"><legend className="mb-2 text-sm font-medium">Período das execuções</legend><div className="space-y-1"><Label htmlFor="plm-inicio">De</Label><Input id="plm-inicio" type="date" value={inicio} onChange={e => { setInicio(e.target.value); setDetailPage(1); }} /></div><div className="space-y-1"><Label htmlFor="plm-fim">Até</Label><Input id="plm-fim" type="date" value={fim} onChange={e => { setFim(e.target.value); setDetailPage(1); }} /></div><Button variant="ghost" onClick={() => { setCliente(""); setPlanoId(""); setStatus("todos"); setBusca(""); setInicio(`${hoje.slice(0, 4)}-01-01`); setFim(hoje); setSituacao("todas"); reset(); }}>Limpar filtros</Button></fieldset>
      {periodoInvalido && <p role="alert" className="text-sm text-destructive">A data final deve ser igual ou posterior à data inicial.</p>}
    </section>
    {loading ? <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Carregando dashboard...</div> : <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{indicadores.map(i => <article key={i.nome} className="min-w-0 rounded-lg border border-border bg-card p-4"><div className="flex items-start justify-between gap-2"><p className="break-words text-sm text-muted-foreground">{i.nome}</p><i.icon className={`h-5 w-5 shrink-0 ${i.cor}`} /></div><p className={`mt-3 text-2xl font-bold tabular-nums ${i.cor}`}>{i.valor}</p><p className="mt-1 text-xs text-muted-foreground">{i.detalhe}</p></article>)}</div>
      {!visiveis.length ? <p className="py-14 text-center text-muted-foreground">Nenhum plano encontrado para os filtros selecionados.</p> : <>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="min-w-0 space-y-3"><h2 className="text-lg font-semibold">Situação das atividades</h2>{resumo.situacoes.length ? <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={resumo.situacoes} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}><CartesianGrid stroke="var(--color-border)" vertical={false} /><XAxis dataKey="nome" tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }} /><YAxis allowDecimals={false} width={35} tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }} /><Tooltip /><Bar dataKey="quantidade" name="Atividades" fill="var(--color-chart-2)" maxBarSize={48} isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <p className="py-20 text-center text-muted-foreground">Nenhuma atividade cadastrada.</p>}</section>
          <section className="min-w-0 space-y-3"><h2 className="text-lg font-semibold">Execuções por mês</h2>{!periodoInvalido && resumo.execucoes.length ? <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={resumo.meses} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}><CartesianGrid stroke="var(--color-border)" vertical={false} /><XAxis dataKey="mes" tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }} /><YAxis allowDecimals={false} width={35} tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }} /><Tooltip /><Legend /><Bar dataKey="quantidade" name="Execuções" fill="var(--color-success)" maxBarSize={40} isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <p className="py-20 text-center text-muted-foreground">{periodoInvalido ? "Período inválido." : "Nenhuma execução no período."}</p>}</section>
        </div>
        <section className="space-y-3 border-t border-border pt-5"><h2 className="text-lg font-semibold">Acompanhamento por plano</h2><Table><TableHeader><TableRow><TableHead>Plano / Cliente</TableHead><TableHead>Status</TableHead><TableHead>Atividades</TableHead><TableHead>Atrasadas</TableHead><TableHead>Próximas 7 dias</TableHead><TableHead>Execuções no período</TableHead><TableHead>Última no período</TableHead><TableHead /></TableRow></TableHeader><TableBody>{paginate(resumo.porPlano, page, 10).paginated.map(r => <TableRow key={r.plano.id}><TableCell className="min-w-56"><p className="font-medium">{r.plano.titulo}</p><p className="text-xs text-muted-foreground">{r.plano.cliente_nome}</p><p className="text-xs text-muted-foreground">Contrato: {r.plano.contrato || "—"}</p></TableCell><TableCell><Badge variant="outline">{r.plano.status}</Badge></TableCell><TableCell>{r.atividades}</TableCell><TableCell className={r.atrasadas ? "font-semibold text-destructive" : ""}>{r.atrasadas}</TableCell><TableCell>{r.proximas}</TableCell><TableCell>{periodoInvalido ? "—" : r.execucoes}</TableCell><TableCell>{exibirDataPlm(r.ultima)}</TableCell><TableCell><Button variant="outline" size="sm" aria-label={`Detalhar ${r.plano.titulo}`} onClick={() => { setPlanoId(r.plano.id); setTab("atividades"); setSituacao("todas"); reset(); }}>Detalhar<ChevronRight className="ml-1 h-4 w-4" /></Button></TableCell></TableRow>)}</TableBody></Table><PaginationControls currentPage={page} pageSize={10} totalItems={resumo.porPlano.length} onPageChange={setPage} /></section>
        {plano && <section className="space-y-4 border-t border-border pt-5" aria-label="Detalhes do plano"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="break-words text-xl font-semibold">{plano.titulo}</h2><p className="break-words text-sm text-muted-foreground">{plano.cliente_nome} • RT: {plano.responsavel_tecnico_nome || "—"}</p><p className="text-sm text-muted-foreground">Vigência: {exibirDataPlm(plano.vigencia_inicio)} a {exibirDataPlm(plano.vigencia_fim)}</p></div><Button variant="outline" onClick={() => { setPlanoId(""); reset(); }}>Todos os planos</Button></div>
          <Tabs value={tab} onValueChange={v => { setTab(v); setDetailPage(1); }}><TabsList><TabsTrigger value="atividades">Atividades ({resumo.atividades.length})</TabsTrigger><TabsTrigger value="historico">Execuções ({resumo.execucoes.length})</TabsTrigger></TabsList></Tabs>
          {tab === "atividades" ? <><Select value={situacao} onValueChange={v => { setSituacao(v); setDetailPage(1); }}><SelectTrigger aria-label="Situação das atividades" className="w-full sm:w-64"><SelectValue /></SelectTrigger><SelectContent>{["todas", ...new Set(resumo.situacoes.map(s => s.nome))].map(s => <SelectItem key={s} value={s}>{s === "todas" ? "Todas as situações" : s}</SelectItem>)}</SelectContent></Select><Table><TableHeader><TableRow><TableHead>Atividade / Equipamento</TableHead><TableHead>Tipo</TableHead><TableHead>Periodicidade</TableHead><TableHead>Responsável</TableHead><TableHead>Próxima execução</TableHead><TableHead>Situação</TableHead></TableRow></TableHeader><TableBody>{paginate(atividadesDetalhe, detailPage, 10).paginated.map(a => <TableRow key={a.id}><TableCell className="min-w-52"><p>{a.descricao}</p><p className="text-xs text-muted-foreground">{a.equipamento_nome || "—"}</p></TableCell><TableCell>{a.tipo || "—"}</TableCell><TableCell>{a.periodicidade || "—"}</TableCell><TableCell>{a.responsavel || "—"}</TableCell><TableCell>{exibirDataPlm(a.proxima_execucao)}</TableCell><TableCell><Badge variant={situacaoAtividadePlm(a, hoje) === "Atrasada" ? "destructive" : "outline"}>{situacaoAtividadePlm(a, hoje)}</Badge></TableCell></TableRow>)}</TableBody></Table>{!atividadesDetalhe.length && <p className="py-6 text-center text-muted-foreground">Nenhuma atividade encontrada.</p>}<PaginationControls currentPage={detailPage} pageSize={10} totalItems={atividadesDetalhe.length} onPageChange={setDetailPage} /></> : <><Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Atividade</TableHead><TableHead>Responsável</TableHead><TableHead>Conformidade</TableHead><TableHead>O.S.</TableHead><TableHead>Observações</TableHead></TableRow></TableHeader><TableBody>{paginate(historico, detailPage, 10).paginated.map(e => <TableRow key={e.id}><TableCell>{exibirDataPlm(e.data_execucao)}</TableCell><TableCell className="min-w-48">{nomesAtividades.get(e.atividade_id) || "Atividade não disponível"}</TableCell><TableCell>{e.responsavel || "—"}</TableCell><TableCell>{typeof e.percentual_conformidade === "number" ? `${e.percentual_conformidade}%` : "—"}</TableCell><TableCell>{e.os_numero || "—"}</TableCell><TableCell className="min-w-48 whitespace-pre-wrap">{e.observacoes || "—"}</TableCell></TableRow>)}</TableBody></Table>{!historico.length && <p className="py-6 text-center text-muted-foreground">Nenhuma execução no período.</p>}<PaginationControls currentPage={detailPage} pageSize={10} totalItems={historico.length} onPageChange={setDetailPage} /></>}
        </section>}
      </>}
    </>}
    <Dialog open={Boolean(arquivo)} onOpenChange={open => { if (!open) setArquivo(null); }}><DialogContent><DialogHeader><DialogTitle>Relatório pronto</DialogTitle><DialogDescription className="break-all">{arquivo?.nome}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setArquivo(null)}>Fechar</Button><Button onClick={() => { if (arquivo) void baixarDashboardPlm(arquivo.blob, arquivo.nome).catch(() => toast.error("Não foi possível baixar o arquivo.")); }}><Download className="mr-2 h-4 w-4" />Baixar arquivo</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}