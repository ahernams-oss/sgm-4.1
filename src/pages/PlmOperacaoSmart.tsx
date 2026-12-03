import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, ClipboardList, History, Loader2, RefreshCw, Search, Smartphone, Wrench } from "lucide-react";
import { toast } from "sonner";
import { usePlanosManutencao, type PlanoAtividade } from "@/contexts/PlanosManutencaoContext";
import { useClientes } from "@/contexts/ClientesContext";
import { usePermissao } from "@/hooks/usePermissao";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import { atividadePlmAtrasada, buscarPlm, dataPlmHoje, exibirDataPlm, proximaExecucaoPlm } from "@/lib/plmSmart";

export default function PlmOperacaoSmart() {
  const { planos, atividades, execucoes, loading, refresh, addExecucao, updateAtividade } = usePlanosManutencao();
  const { clientes } = useClientes();
  const { tem } = usePermissao();
  const [cliente, setCliente] = useState("");
  const [busca, setBusca] = useState("");
  const [planoId, setPlanoId] = useState("");
  const [tab, setTab] = useState("atividades");
  const [filtro, setFiltro] = useState("todas");
  const [executando, setExecutando] = useState<PlanoAtividade | null>(null);
  const [data, setData] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [conformidade, setConformidade] = useState("100");
  const [checks, setChecks] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const hoje = dataPlmHoje();
  const clientesList = useMemo(() => clientes.filter(c => c.tipo === "Cliente"), [clientes]);
  const idsClientes = useMemo(() => new Set(clientesList.map(c => c.id)), [clientesList]);
  const planosAcessiveis = useMemo(() => planos.filter(p => idsClientes.has(p.cliente_id) && (!cliente || p.cliente_id === cliente)), [planos, idsClientes, cliente]);
  const plano = planosAcessiveis.find(p => p.id === planoId);
  const atividadesPlano = atividades.filter(a => a.plano_id === plano?.id);
  const atrasadas = atividadesPlano.filter(a => atividadePlmAtrasada(a, hoje));
  const historico = execucoes.filter(e => e.plano_id === plano?.id).sort((a, b) => b.data_execucao.localeCompare(a.data_execucao));
  const podeExecutar = tem("plano_manutencao.editar");
  const abrirExecucao = (a: PlanoAtividade) => {
    setData(dataPlmHoje()); setResponsavel(a.responsavel || ""); setObservacoes(""); setConformidade("100"); setChecks([]); setExecutando(a);
  };
  const registrar = async () => {
    if (!plano || !executando || salvando) return;
    if (!podeExecutar) { toast.error("Você não possui permissão para registrar a execução."); return; }
    const percentual = Number(conformidade.replace(",", "."));
    if (!data || !responsavel.trim() || !conformidade.trim() || !Number.isFinite(percentual) || percentual < 0 || percentual > 100) {
      toast.error("Informe a data, o responsável e a conformidade entre 0 e 100%."); return;
    }
    setSalvando(true);
    try {
      const registro = await addExecucao({
        plano_id: plano.id, atividade_id: executando.id, data_execucao: data,
        responsavel: responsavel.trim(), observacoes: observacoes.trim(), percentual_conformidade: percentual,
        checklist_resultado: (executando.checklist || []).map(item => ({ ...item, realizado: checks.includes(item.id) })),
        evidencias: [], os_id: "", os_numero: 0,
      });
      if (!registro) { toast.error("Não foi possível salvar a execução. Os dados foram mantidos."); return; }
      // A execução já foi persistida: fechar evita reenviá-la caso a atualização da agenda falhe.
      setExecutando(null);
      const ok = await updateAtividade(executando.id, { proxima_execucao: proximaExecucaoPlm(data, executando.periodicidade), status: "Em Dia" });
      if (!ok) toast.warning("Execução salva, mas a próxima data não foi atualizada. Confira no plano de manutenção.");
    } catch {
      toast.error("Não foi possível concluir a operação. Confira o histórico antes de tentar novamente.");
    } finally { setSalvando(false); }
  };

  return <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><Smartphone className="h-7 w-7 shrink-0 text-primary" /><h1 className="text-xl font-serif font-bold sm:text-2xl">Operação SMART PLM</h1></div>
      <Button variant="outline" size="icon" title="Atualizar planos" aria-label="Atualizar planos" disabled={loading || atualizando} onClick={async () => { setAtualizando(true); try { await refresh(); } finally { setAtualizando(false); } }}><RefreshCw className={`h-4 w-4 ${loading || atualizando ? "animate-spin" : ""}`} /></Button>
    </header>
    <div className="space-y-3 border-b border-border pb-5">
      <TomadorSelect value={cliente} onValueChange={id => { setCliente(id); setPlanoId(""); setBusca(""); }} options={clientesList} todosLabel="Todos os clientes" label="Cliente da operação PLM" />
      <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" value={busca} onChange={e => setBusca(e.target.value)} placeholder={plano ? "Buscar atividade, equipamento ou responsável..." : "Buscar plano, cliente ou contrato..."} aria-label="Buscar na operação PLM" /></div>
    </div>
    {loading ? <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Carregando planos...</div> : !plano ? <>
      <div className="flex items-center gap-2 text-sm text-muted-foreground"><ClipboardList className="h-4 w-4" />{planosAcessiveis.length} planos</div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {planosAcessiveis.filter(p => buscarPlm(`${p.titulo} ${p.cliente_nome} ${p.contrato}`, busca)).map(p => {
          const ats = atividades.filter(a => a.plano_id === p.id);
          const atrasos = ats.filter(a => atividadePlmAtrasada(a, hoje)).length;
          return <article key={p.id} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2"><Wrench className="h-5 w-5 shrink-0 text-primary" /><Badge variant="outline">{p.status}</Badge></div>
            <h2 className="break-words font-semibold">{p.titulo}</h2><p className="break-words text-sm text-muted-foreground">{p.cliente_nome}</p>
            <p className="text-xs text-muted-foreground">Contrato: {p.contrato || "—"}</p>
            <div className="flex flex-wrap gap-2"><Badge variant="secondary">{ats.length} atividades</Badge>{atrasos > 0 && <Badge variant="destructive">{atrasos} atrasadas</Badge>}</div>
            <p className="text-xs text-muted-foreground">Vigência: {exibirDataPlm(p.vigencia_inicio)} a {exibirDataPlm(p.vigencia_fim)}</p>
            <Button className="mt-auto min-h-11 justify-between" variant="outline" onClick={() => { setPlanoId(p.id); setBusca(""); setTab("atividades"); setFiltro("todas"); }}>Abrir operação<ArrowRight className="h-4 w-4" /></Button>
          </article>;
        })}
      </div>
      {!planosAcessiveis.some(p => buscarPlm(`${p.titulo} ${p.cliente_nome} ${p.contrato}`, busca)) && <p className="py-12 text-center text-muted-foreground">Nenhum plano encontrado.</p>}
    </> : <>
      <Button variant="ghost" onClick={() => { setPlanoId(""); setBusca(""); }}><ArrowLeft className="mr-2 h-4 w-4" />Planos</Button>
      <section className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-lg font-semibold">{plano.titulo}</h2><Badge variant="outline">{plano.status}</Badge></div><p className="break-words text-sm text-muted-foreground">{plano.cliente_nome} • Contrato {plano.contrato || "—"}</p>{plano.escopo && <p className="whitespace-pre-wrap break-words text-sm">{plano.escopo}</p>}</section>
      <Tabs value={tab} onValueChange={setTab}><TabsList className="grid h-auto w-full grid-cols-2"><TabsTrigger className="min-h-11 gap-2" value="atividades"><ClipboardList className="h-4 w-4" />Atividades ({atividadesPlano.length})</TabsTrigger><TabsTrigger className="min-h-11 gap-2" value="historico"><History className="h-4 w-4" />Histórico ({historico.length})</TabsTrigger></TabsList></Tabs>
      {tab === "atividades" ? <>
        <Tabs value={filtro} onValueChange={setFiltro}><TabsList className="grid h-auto w-full grid-cols-3"><TabsTrigger className="min-h-11" value="todas">Todas</TabsTrigger><TabsTrigger className="min-h-11" value="atrasadas">Atrasadas ({atrasadas.length})</TabsTrigger><TabsTrigger className="min-h-11" value="pendentes">Pendentes</TabsTrigger></TabsList></Tabs>
        <div className="grid gap-3 md:grid-cols-2">{atividadesPlano.filter(a => buscarPlm(`${a.descricao} ${a.equipamento_nome} ${a.responsavel}`, busca) && (filtro === "todas" || (filtro === "atrasadas" ? atividadePlmAtrasada(a, hoje) : a.status === "Pendente"))).sort((a, b) => Number(atividadePlmAtrasada(b, hoje)) - Number(atividadePlmAtrasada(a, hoje))).map(a => <article key={a.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap gap-2"><Badge variant={atividadePlmAtrasada(a, hoje) ? "destructive" : "secondary"}>{atividadePlmAtrasada(a, hoje) ? "Atrasada" : a.status}</Badge><Badge variant="outline">{a.periodicidade}</Badge><Badge variant="outline">{a.prioridade}</Badge></div>
          <h3 className="break-words font-semibold">{a.descricao}</h3><p className="break-words text-sm text-muted-foreground">{a.equipamento_nome || "Sem equipamento vinculado"}</p>
          <div className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-primary" />Próxima: {exibirDataPlm(a.proxima_execucao)}</div><p className="break-words text-sm">Responsável: {a.responsavel || "—"}</p>{a.observacoes && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{a.observacoes}</p>}
          {podeExecutar && <Button className="min-h-11 w-full gap-2" onClick={() => abrirExecucao(a)}><CheckCircle2 className="h-4 w-4" />Registrar execução</Button>}
        </article>)}</div>
        {!atividadesPlano.some(a => buscarPlm(`${a.descricao} ${a.equipamento_nome} ${a.responsavel}`, busca) && (filtro === "todas" || (filtro === "atrasadas" ? atividadePlmAtrasada(a, hoje) : a.status === "Pendente"))) && <p className="py-10 text-center text-muted-foreground">Nenhuma atividade encontrada.</p>}
      </> : <div className="space-y-3">{historico.filter(e => buscarPlm(`${atividadesPlano.find(a => a.id === e.atividade_id)?.descricao || ""} ${e.responsavel} ${e.observacoes}`, busca)).map(e => <article key={e.id} className="space-y-2 rounded-lg border border-border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm">{exibirDataPlm(e.data_execucao)}</span><Badge variant="secondary">{e.percentual_conformidade}% conformidade</Badge></div><h3 className="break-words font-semibold">{atividadesPlano.find(a => a.id === e.atividade_id)?.descricao || "Atividade"}</h3><p className="break-words text-sm">{e.responsavel || "—"}</p><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{e.observacoes || "Sem observações"}</p>{e.os_numero > 0 && <p className="text-xs">OS {e.os_numero}</p>}</article>)}{historico.length === 0 && <p className="py-10 text-center text-muted-foreground">Nenhuma execução registrada.</p>}</div>}
    </>}
    <Dialog open={Boolean(executando)} onOpenChange={open => { if (!open && !salvando) setExecutando(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" onInteractOutside={e => { if (salvando) e.preventDefault(); }}><DialogHeader><DialogTitle>Registrar execução</DialogTitle><DialogDescription className="break-words">{executando?.descricao}</DialogDescription></DialogHeader>
      <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="plm-data">Data da execução *</Label><Input id="plm-data" type="date" value={data} disabled={salvando} onChange={e => setData(e.target.value)} /></div><div className="space-y-1"><Label htmlFor="plm-conformidade">Conformidade (%) *</Label><Input id="plm-conformidade" type="number" min={0} max={100} value={conformidade} disabled={salvando} onChange={e => setConformidade(e.target.value)} /></div></div>
        <div className="space-y-1"><Label htmlFor="plm-responsavel">Responsável pela execução *</Label><Input id="plm-responsavel" value={responsavel} disabled={salvando} onChange={e => setResponsavel(e.target.value)} /></div>
        {Boolean(executando?.checklist?.length) && <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium">Checklist</legend>{executando?.checklist.map(item => <label key={item.id} className="flex min-h-11 items-start gap-3 rounded border border-border p-3"><Checkbox className="mt-0.5" disabled={salvando} checked={checks.includes(item.id)} onCheckedChange={v => setChecks(prev => v === true ? [...prev, item.id] : prev.filter(id => id !== item.id))} /><span className="break-words text-sm">{item.descricao}</span></label>)}</fieldset>}
        <div className="space-y-1"><Label htmlFor="plm-observacoes">Observações</Label><Textarea id="plm-observacoes" rows={3} value={observacoes} disabled={salvando} onChange={e => setObservacoes(e.target.value)} /></div>
      </div><DialogFooter><Button variant="outline" disabled={salvando} onClick={() => setExecutando(null)}>Cancelar</Button><Button disabled={salvando} className="min-h-11 gap-2" onClick={registrar}>{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Salvar execução</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>;
}