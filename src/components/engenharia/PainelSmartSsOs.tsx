import { useEffect, useRef, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, ClipboardList, Wrench, RefreshCw, Maximize2, Minimize2, Pause, Play, MapPin, Search, ShieldCheck, Tv } from "lucide-react";
import { useClientes } from "@/contexts/ClientesContext";
import { usePermissao } from "@/hooks/usePermissao";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { carregarPainelSmart } from "@/lib/painelSmartSsOs.functions";
import { agruparCartoesPainel, INTERVALO_ATUALIZACAO_PAINEL_MS, resumirPainel, filtrarPainel, etapaPainel, type RegistroPainel } from "@/lib/painelSmartSsOs";
import { cn } from "@/lib/utils";

const api = getRouteApi("/engenharia/painel-smart-ssos");

export function PainelSmartConteudo({ registros, busca, tipo, etapa, pagina, onPagina, onFiltro, modoTv = false }: {
  registros: RegistroPainel[]; busca: string; tipo: string; etapa: string;
  pagina: number; onPagina: (pagina: number) => void;
  onFiltro: (tipo: string, etapa: string) => void;
  modoTv?: boolean;
}) {
  const encontrados = filtrarPainel(registros, tipo, etapa, busca);
  const paginas = Math.max(1, Math.ceil(encontrados.length / 20));
  const atual = Math.min(pagina, paginas);
  const visiveis = encontrados.slice((atual - 1) * 20, atual * 20);
  return <>
    <div className="painel-smart-indicadores grid gap-4 lg:grid-cols-2">
      {(["SS", "OS"] as const).map(origem => <section key={origem} className={cn("painel-smart-bloco", origem === "OS" && "painel-smart-os")}>
        <header className="flex items-center gap-3 border-b border-border p-4">
          <span className="rounded-xl bg-primary/20 p-2 text-primary">{origem === "SS" ? <ClipboardList /> : <Wrench />}</span>
          <h2 className="min-w-0 flex-1 font-bold">{origem === "SS" ? "SOLICITAÇÕES DE SERVIÇO" : "ORDENS DE SERVIÇO"}</h2>
          <span className="text-3xl font-bold tabular-nums">{registros.filter(r => r.origem === origem).length}</span>
        </header>
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3">
          {resumirPainel(registros, origem).map(e => <button key={e.etapa} onClick={() => { if (!modoTv) onFiltro(origem, e.etapa); }} aria-pressed={!modoTv && tipo === origem && etapa === e.etapa}
            className={cn("rounded-xl border border-border bg-background/40 p-3 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary", tipo === origem && etapa === e.etapa && "border-primary bg-primary/15")}>
            <span className="block min-h-8 text-xs font-medium text-muted-foreground">{e.etapa}</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums text-primary">{e.total}</span>
          </button>)}
        </div>
      </section>)}
    </div>
    {!modoTv && <section className="painel-smart-bloco mt-4 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold">Acompanhamento SMART</h2><p className="text-xs text-muted-foreground">{encontrados.length} registros · {tipo} · {etapa}</p></div>
        <Button variant="outline" size="sm" onClick={() => onFiltro("Todos", "Todas")}>Todas as etapas</Button>
      </div>
      {encontrados.length === 0 ? <p className="py-8 text-center text-muted-foreground">Nenhum registro nos filtros selecionados.</p>
        : <div className="grid items-start gap-4 lg:grid-cols-2">{(["SS", "OS"] as const).map(origem => <section key={origem} aria-label={origem === "SS" ? "Cartões SS" : "Cartões OS"} className={cn("min-w-0 rounded-xl border border-border p-3 sm:p-4", origem === "OS" && "painel-smart-os")}>
          <header className="mb-4 flex items-center gap-2 border-b border-border pb-3 text-primary">
            {origem === "SS" ? <ClipboardList className="h-5 w-5 shrink-0" /> : <Wrench className="h-5 w-5 shrink-0" />}
            <h3 className="min-w-0 flex-1 font-bold">{origem === "SS" ? "SS — Solicitações de Serviço" : "OS — Ordens de Serviço"}</h3>
            <span className="text-sm tabular-nums">{visiveis.filter(r => r.origem === origem).length} nesta página</span>
          </header>
          {agruparCartoesPainel(visiveis, origem).length === 0 ? <p className="py-6 text-sm text-muted-foreground">Nenhum cartão de {origem} nesta página.</p> : agruparCartoesPainel(visiveis, origem).map(grupo => <section key={grupo.etapa} aria-label={`${origem} — ${grupo.etapa}`} className="mb-4 last:mb-0">
            <h4 className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary"><span>{grupo.etapa}</span><span className="tabular-nums">{grupo.registros.length}</span></h4>
            <div className="grid gap-3">{grupo.registros.map(r => <article key={`${r.origem}:${r.id}`} className="min-w-0 rounded-xl border border-border bg-background/50 p-4">
          <div className="flex items-start justify-between gap-3"><span className="text-lg font-bold text-primary">{r.origem} {r.numero}</span><span className="rounded-md bg-primary/15 px-2 py-1 text-xs text-primary">{etapaPainel(r)}</span></div>
          <p className="mt-3 line-clamp-3 text-sm font-medium">{r.descricao || "Sem descrição"}</p>
          <p className="mt-3 flex items-start gap-1 text-xs text-muted-foreground"><MapPin className="h-4 w-4 shrink-0" />{[r.local, r.pavimento, r.setor].filter(Boolean).join(" · ") || "Local não informado"}</p>
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{r.prioridade || "Sem prioridade"}</span><span>{r.data.slice(0, 10).split("-").reverse().join("/")}</span></div>
        </article>)}</div></section>)}
        </section>)}</div>}
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>Página {atual} de {paginas} · máximo de 20 registros</span>
        <div className="flex gap-2"><Button variant="outline" size="sm" disabled={atual <= 1} onClick={() => onPagina(atual - 1)}>Anterior</Button><Button variant="outline" size="sm" disabled={atual >= paginas} onClick={() => onPagina(atual + 1)}>Próxima</Button></div>
      </footer>
    </section>}
  </>;
}

export default function PainelSmartSsOs() {
  const search = api.useSearch();
  const navigate = api.useNavigate();
  const { clientes } = useClientes();
  const { usuarioLogado, temModulo } = usePermissao();
  const carregar = useServerFn(carregarPainelSmart);
  const [automatico, setAutomatico] = useState(true);
  const [cheio, setCheio] = useState(false);
  const [modoTv, setModoTv] = useState(false);
  const [agora, setAgora] = useState("");
  const raiz = useRef<HTMLDivElement>(null);
  const cliente = clientes.find(c => c.id === search.cliente && c.tipo === "Cliente");
  const autorizado = temModulo("painel_smart_ssos");
  const query = useQuery({
    queryKey: ["painel-smart-ssos", usuarioLogado?.id, cliente?.id],
    queryFn: () => carregar({ data: { cliente: cliente!.id } }),
    enabled: autorizado && !!cliente,
    staleTime: 15_000, refetchInterval: automatico ? INTERVALO_ATUALIZACAO_PAINEL_MS : false, refetchIntervalInBackground: false,
  });
  useEffect(() => {
    const atualizar = () => setAgora(new Date().toLocaleTimeString("pt-BR"));
    atualizar(); const timer = setInterval(atualizar, 1000);
    const fullscreen = () => {
      const ativo = document.fullscreenElement === raiz.current;
      setCheio(ativo);
      if (!ativo) setModoTv(false);
    };
    document.addEventListener("fullscreenchange", fullscreen);
    return () => { clearInterval(timer); document.removeEventListener("fullscreenchange", fullscreen); };
  }, []);
  const mudar = (patch: Partial<typeof search>) => { void navigate({ to: ".", search: prev => ({ ...prev, pagina: 1, ...patch }), replace: true }); };
  const sair = async () => {
    setCheio(false);
    setModoTv(false);
    if (document.fullscreenElement === raiz.current) {
      try { await document.exitFullscreen(); } catch { /* The normal layout is already restored. */ }
    }
  };
  const expandir = async () => {
    setCheio(true);
    try { await raiz.current?.requestFullscreen(); }
    catch { /* Keep the viewport expansion when native fullscreen is blocked in preview. */ }
  };
  const telaCheia = async () => {
    if (cheio) await sair();
    else await expandir();
  };
  const alternarTv = async () => {
    if (modoTv) {
      await sair();
    } else {
      setModoTv(true);
      await expandir();
    }
  };
  const registros = cliente && autorizado ? query.data ?? [] : [];
  const etapas = [...new Set([...resumirPainel(registros, "SS"), ...resumirPainel(registros, "OS")].map(e => e.etapa))];
  return <div ref={raiz} className={cn("dark painel-smart min-h-[calc(100dvh-4rem)] space-y-4 rounded-xl p-3 text-foreground sm:p-5", cheio && "fixed inset-0 z-50 overflow-y-auto rounded-none", modoTv && "painel-smart-tv")}>
    <header className="painel-smart-bloco grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4 lg:flex">
      <div className="flex min-w-0 flex-1 items-center gap-3"><span className="rounded-xl bg-primary/20 p-3 text-primary"><Activity /></span><div className="min-w-0"><h1 className="text-lg font-bold">Painel SMART SS / OS</h1><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><ShieldCheck className="h-3 w-3" />Somente acompanhamento</p></div></div>
      <div className="hidden min-w-0 flex-1 lg:block"><p className="text-[10px] font-semibold tracking-widest text-muted-foreground">CLIENTE EM FOCO</p><p className="mt-1 line-clamp-2 text-sm font-bold">{cliente?.nome || "Selecione um cliente"}</p></div>
      <div className="text-right"><time className="text-xl font-bold tabular-nums">{agora || "—"}</time><p className="text-[10px] text-muted-foreground">{automatico ? `Atualização a cada ${INTERVALO_ATUALIZACAO_PAINEL_MS / 1000}s` : "Atualização pausada"}</p></div>
      <div className="col-span-2 flex justify-end gap-2 lg:col-span-1">
        <Button variant="outline" disabled={!cliente} aria-pressed={modoTv} onClick={() => void alternarTv()}><Tv className="h-4 w-4" />Modo TV</Button>
        {(cheio || modoTv) && <Button variant="outline" onClick={() => void sair()}>Sair</Button>}
        <Button size="icon" variant="outline" aria-label={automatico ? "Pausar atualização" : "Retomar atualização"} onClick={() => setAutomatico(v => !v)}>{automatico ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
        <Button size="icon" variant="outline" aria-label="Atualizar painel" disabled={!cliente || query.isFetching} onClick={() => void query.refetch()}><RefreshCw className={cn("h-4 w-4", query.isFetching && "animate-spin")} /></Button>
        <Button size="icon" variant="outline" title={cheio ? "Recolher painel" : "Expandir painel"} aria-label={cheio ? "Recolher painel" : "Expandir painel"} onClick={() => void telaCheia()}>{cheio ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</Button>
      </div>
    </header>
    {!modoTv && <section className="painel-smart-bloco space-y-3 p-4">
      <div className="max-w-3xl"><p className="mb-2 text-xs font-semibold text-primary">CLIENTE</p><TomadorSelect value={cliente?.id || ""} onValueChange={id => mudar({ cliente: id, etapa: "Todas" })} options={clientes.filter(c => c.tipo === "Cliente")} label="Cliente do painel" placeholder="Selecione o cliente para acompanhar SS e O.S." /></div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_240px]">
        <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Buscar registros" placeholder="Nº, descrição, local ou setor..." value={search.busca} onChange={e => mudar({ busca: e.target.value })} /></div>
        <Select value={search.tipo} onValueChange={tipo => mudar({ tipo, etapa: "Todas" })}><SelectTrigger aria-label="Tipo de registro"><SelectValue /></SelectTrigger><SelectContent>{["Todos", "SS", "OS"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select>
        <Select value={search.etapa} onValueChange={etapa => mudar({ etapa })}><SelectTrigger aria-label="Etapa"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Todas">Todas as etapas</SelectItem>{etapas.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent></Select>
      </div>
    </section>}
    {!cliente ? <p className="painel-smart-bloco p-10 text-center text-muted-foreground">Selecione um cliente para carregar o painel.</p>
      : query.isError ? <div role="alert" className="painel-smart-bloco p-8 text-center"><p>{query.error instanceof Error ? query.error.message : "Não foi possível atualizar o painel."}</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Tentar novamente</Button></div>
      : query.isPending ? <p role="status" className="painel-smart-bloco p-10 text-center">Carregando SS e O.S....</p>
      : <><p className="painel-smart-atualizacao text-right text-xs text-muted-foreground">Última atualização: {query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toLocaleTimeString("pt-BR") : "—"}{!modoTv && " · Toque em uma etapa para filtrar os cartões."}</p><PainelSmartConteudo modoTv={modoTv} registros={registros} busca={search.busca} tipo={search.tipo} etapa={search.etapa} pagina={search.pagina} onPagina={pagina => mudar({ pagina })} onFiltro={(tipo, etapa) => mudar({ tipo, etapa })} /></>}
  </div>;
}