import { useMemo, useState } from "react";
import { CalendarDays, Camera, CheckCircle2, Loader2, MapPin, RefreshCw, Search, Smartphone, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { usePlanosManutencao, type PlanoAtividade } from "@/contexts/PlanosManutencaoContext";
import { useClientes } from "@/contexts/ClientesContext";
import { useFuncionarios } from "@/contexts/FuncionariosContext";
import { usePermissao } from "@/hooks/usePermissao";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import BuscaSelect from "@/components/BuscaSelect";
import { ResumoValores, brl } from "@/components/plano/ItensContratoPlano";
import { cn } from "@/lib/utils";
import { atividadePlmAtrasada, buscarPlm, dataPlmHoje, exibirDataPlm, proximaExecucaoPlm } from "@/lib/plmSmart";
import { contratoDoPlano, itensExecutados, resumoItensPlano } from "@/lib/itensPlanoManutencao";
import { primeiroBdiInformado } from "@/lib/bdisContrato";
import { responsaveisDoCliente } from "@/lib/responsavelPlanoManutencao";
import { useOsPreventivaPlano } from "@/hooks/useOsPreventivaPlano";
import { rotuloSetor } from "@/lib/localSetoresPlano";

type Aba = "executar" | "atrasadas" | "executadas";
interface Foto { id: string; url: string }
const MAX_FOTOS = 6;
const ondeAtividade = (a: PlanoAtividade) => [a.local_descricao, ...(a.setores ?? []).map(rotuloSetor)].filter(Boolean).join(" · ");

/** SMART PLANO: execução em campo das atividades do Plano de Manutenção, no mesmo modelo da OS SMART. */
export default function PlmOperacaoSmart() {
  const { planos, atividades, execucoes, loading, refresh, addExecucao, updateAtividade } = usePlanosManutencao();
  const { clientes } = useClientes();
  const { funcionarios } = useFuncionarios();
  const { tem } = usePermissao();
  const podeExecutar = tem("plano_manutencao.editar");
  const osPlano = useOsPreventivaPlano();
  const [cliente, setCliente] = useState("");
  const [busca, setBusca] = useState("");
  const [aba, setAba] = useState<Aba>("executar");
  const [alvoId, setAlvoId] = useState("");
  const [data, setData] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [conformidade, setConformidade] = useState("100");
  const [checks, setChecks] = useState<string[]>([]);
  const [qtds, setQtds] = useState<Record<string, string>>({});
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [busy, setBusy] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const hoje = dataPlmHoje();

  const clientesList = useMemo(() => clientes.filter(c => c.tipo === "Cliente"), [clientes]);
  const planosPorId = useMemo(() => {
    const ids = new Set(clientesList.map(c => c.id));
    return new Map(planos.filter(p => ids.has(p.cliente_id) && (!cliente || p.cliente_id === cliente)).map(p => [p.id, p]));
  }, [planos, clientesList, cliente]);
  const atividadesPorId = useMemo(() => new Map(atividades.map(a => [a.id, a])), [atividades]);
  const doCliente = useMemo(() => atividades.filter(a => planosPorId.has(a.plano_id)), [atividades, planosPorId]);
  const historico = useMemo(() => execucoes.filter(e => planosPorId.has(e.plano_id))
    .sort((a, b) => b.data_execucao.localeCompare(a.data_execucao) || String(b.created_at).localeCompare(String(a.created_at))), [execucoes, planosPorId]);
  const atrasadas = useMemo(() => doCliente.filter(a => atividadePlmAtrasada(a, hoje)), [doCliente, hoje]);
  const lista = useMemo(() => (aba === "atrasadas" ? atrasadas : doCliente)
    .filter(a => buscarPlm([a.descricao, planosPorId.get(a.plano_id)?.titulo, planosPorId.get(a.plano_id)?.cliente_nome, ondeAtividade(a), a.equipamento_nome, a.responsavel].join(" "), busca))
    .sort((a, b) => Number(atividadePlmAtrasada(b, hoje)) - Number(atividadePlmAtrasada(a, hoje))
      || (a.proxima_execucao || "9999").localeCompare(b.proxima_execucao || "9999")), [aba, atrasadas, doCliente, planosPorId, busca, hoje]);
  const historicoVisivel = useMemo(() => historico.filter(e => buscarPlm([atividadesPorId.get(e.atividade_id)?.descricao, planosPorId.get(e.plano_id)?.titulo, e.responsavel, e.observacoes].join(" "), busca)), [historico, atividadesPorId, planosPorId, busca]);

  const alvo = alvoId ? atividadesPorId.get(alvoId) ?? null : null;
  const planoAlvo = alvo ? planosPorId.get(alvo.plano_id) ?? planos.find(p => p.id === alvo.plano_id) : undefined;
  // BDI do contrato do cliente indicado no plano, como na tela do Plano de Manutenção
  const contratosAlvo = clientes.find(c => c.id === planoAlvo?.cliente_id)?.contratos ?? [];
  const bdi = primeiroBdiInformado([contratoDoPlano(contratosAlvo, planoAlvo?.contrato)?.bdi]) ?? 0;
  const itensExec = itensExecutados(alvo?.itens, qtds);
  const resumo = resumoItensPlano(itensExec.map(i => ({ valorUnitario: i.valorUnitario, quantidade: i.quantidadeExecutada })), bdi);
  const responsaveis = useMemo(() => responsaveisDoCliente(funcionarios, planoAlvo?.cliente_id, responsavel), [funcionarios, planoAlvo?.cliente_id, responsavel]);
  // Sem funcionário vinculado ao cliente, o responsável é digitado: o campo é obrigatório e a lista ficaria vazia.
  const semVinculados = useMemo(() => responsaveisDoCliente(funcionarios, planoAlvo?.cliente_id).length === 0, [funcionarios, planoAlvo?.cliente_id]);
  const ABAS: { id: Aba; label: string; total: number }[] = [
    { id: "executar", label: "A executar", total: doCliente.length },
    { id: "atrasadas", label: "Atrasadas", total: atrasadas.length },
    { id: "executadas", label: "Executadas", total: historico.length },
  ];

  const abrir = (a: PlanoAtividade) => {
    setData(dataPlmHoje()); setResponsavel(a.responsavel || ""); setObservacoes(""); setConformidade("100"); setChecks([]); setFotos([]);
    setQtds(Object.fromEntries((a.itens ?? []).map(i => [i.id, String(i.quantidade)])));
    setAlvoId(a.id);
  };

  const enviarFoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Envie apenas imagens.");
    if (fotos.length >= MAX_FOTOS) return void toast.error(`Máximo de ${MAX_FOTOS} fotos permitidas.`);
    setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `plano-fotos/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("evidencias-anexos").upload(path, file);
      if (error) throw new Error("Erro ao enviar imagem.");
      const { data: pub } = supabase.storage.from("evidencias-anexos").getPublicUrl(path);
      setFotos(prev => [...prev, { id: crypto.randomUUID(), url: pub.publicUrl }]);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao enviar imagem."); }
    finally { setBusy(false); }
  };

  const concluir = async () => {
    if (!alvo || !planoAlvo || busy) return;
    if (!podeExecutar) return void toast.error("Você não possui permissão para registrar a execução.");
    const percentual = Number(conformidade.replace(",", "."));
    if (!data || !responsavel.trim() || !conformidade.trim() || !Number.isFinite(percentual) || percentual < 0 || percentual > 100) {
      return void toast.error("Informe a data, o responsável e a conformidade entre 0 e 100%.");
    }
    setBusy(true);
    try {
      const ordem = await osPlano.concluirNaExecucao({
        plano: planoAlvo, atividade: alvo, bdi: resumo.bdi, itens: itensExec, data, descricao: observacoes.trim(), fotos,
      });
      const registro = await addExecucao({
        plano_id: planoAlvo.id, atividade_id: alvo.id, data_execucao: data,
        responsavel: responsavel.trim(), observacoes: observacoes.trim(), percentual_conformidade: percentual,
        checklist_resultado: (alvo.checklist || []).map(item => ({ ...item, realizado: checks.includes(item.id) })),
        evidencias: fotos, ...ordem,
        itens: itensExec, bdi: resumo.bdi, valor_itens: resumo.itens, valor_total: resumo.total,
      });
      if (!registro) return void toast.error("Não foi possível salvar a execução. Os dados foram mantidos.");
      // A execução já foi gravada: fechar evita reenviá-la caso a atualização da agenda falhe.
      setAlvoId("");
      const ok = await updateAtividade(alvo.id, { proxima_execucao: proximaExecucaoPlm(data, alvo.periodicidade), status: "Em Dia", os_id: "", os_numero: 0 });
      if (!ok) toast.warning("Execução salva, mas a próxima data não foi atualizada. Confira no plano de manutenção.");
    } catch {
      toast.error("Não foi possível concluir a operação. Confira as executadas antes de tentar novamente.");
    } finally { setBusy(false); }
  };

  return <div className="mx-auto max-w-3xl space-y-4 p-3 sm:p-5">
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <Smartphone className="h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0"><h1 className="text-xl font-bold">SMART PLANO</h1><p className="text-xs text-muted-foreground">Execução do Plano de Manutenção em campo</p></div>
      </div>
      <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="Atualizar" disabled={loading || atualizando}
        onClick={async () => { setAtualizando(true); try { await refresh(); } finally { setAtualizando(false); } }}>
        <RefreshCw className={cn("h-5 w-5", (loading || atualizando) && "animate-spin")} />
      </Button>
    </header>

    <section className="space-y-3 rounded-xl border-2 border-primary/40 bg-primary/5 p-3">
      <TomadorSelect value={cliente} onValueChange={setCliente} options={clientesList} todosLabel="Todos os clientes" label="Cliente" />
      <div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" /><Input className="h-11 pl-9" placeholder="Atividade, plano, local, setor..." aria-label="Buscar atividade" value={busca} onChange={e => setBusca(e.target.value)} /></div>
    </section>

    <nav className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {ABAS.map(a => <button key={a.id} type="button" onClick={() => setAba(a.id)} className={cn("min-h-11 rounded-lg px-1 py-2.5 text-xs font-semibold sm:text-sm", aba === a.id ? "bg-background text-primary shadow-sm" : "text-muted-foreground")}>
        {a.label}<span className="ml-1 opacity-70">({a.total})</span>
      </button>)}
    </nav>

    {loading ? <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      : aba === "executadas" ? (historicoVisivel.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhuma execução registrada.</p>
        : <ul className="space-y-3">{historicoVisivel.map(e => {
          const evid: Foto[] = Array.isArray(e.evidencias) ? e.evidencias.filter((f: Foto) => f?.url) : [];
          return <li key={e.id} className="space-y-2 rounded-xl border bg-card p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-sm"><CalendarDays className="h-4 w-4 text-primary" />{exibirDataPlm(e.data_execucao)}</span>
              <Badge variant="secondary">{e.percentual_conformidade}% conformidade</Badge>
            </div>
            <p className="break-words font-medium">{atividadesPorId.get(e.atividade_id)?.descricao || "Atividade"}</p>
            <p className="break-words text-xs text-muted-foreground">{planosPorId.get(e.plano_id)?.titulo}</p>
            <p className="flex items-center gap-1 text-sm"><User className="h-4 w-4 shrink-0 text-muted-foreground" />{e.responsavel || "—"}</p>
            {e.observacoes && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{e.observacoes}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Camera className="h-3.5 w-3.5" />{evid.length} foto(s)</span>
              {(e.itens ?? []).length > 0 && <span className="font-semibold text-foreground">{brl(e.valor_total ?? 0)}</span>}
            </div>
            {evid.length > 0 && <div className="grid grid-cols-3 gap-2">{evid.map(f => <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded-lg border"><img src={f.url} alt="Foto da execução" loading="lazy" className="h-full w-full object-cover" /></a>)}</div>}
          </li>;
        })}</ul>)
      : lista.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhuma atividade nesta etapa.</p>
      : <ul className="space-y-3">{lista.map(a => {
        const atrasada = atividadePlmAtrasada(a, hoje);
        const p = planosPorId.get(a.plano_id);
        return <li key={a.id}>
          <button type="button" onClick={() => abrir(a)} className="w-full rounded-xl border bg-card p-4 text-left shadow-xs active:scale-[0.99]">
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 break-words text-base font-bold text-primary">{a.descricao}</span>
              <Badge className="shrink-0" variant={atrasada ? "destructive" : "secondary"}>{atrasada ? "Atrasada" : a.status}</Badge>
            </div>
            <p className="mt-1 break-words text-sm font-medium">{p?.titulo}{!cliente && p?.cliente_nome ? ` · ${p.cliente_nome}` : ""}</p>
            <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{ondeAtividade(a) || a.equipamento_nome || "Sem local"}</span></p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{exibirDataPlm(a.proxima_execucao || "")} · {a.periodicidade}</span>
              {(a.itens ?? []).length > 0 && <span>{(a.itens ?? []).length} item(ns) · {brl(resumoItensPlano(a.itens, primeiroBdiInformado([contratoDoPlano(clientes.find(c => c.id === p?.cliente_id)?.contratos ?? [], p?.contrato)?.bdi]) ?? 0).total)}</span>}
            </div>
          </button>
        </li>;
      })}</ul>}

    <Sheet open={!!alvo} onOpenChange={v => { if (!v && !busy) setAlvoId(""); }}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-2xl">
        {alvo && <div className="mx-auto max-w-3xl space-y-4 pb-4">
          <SheetHeader><SheetTitle className="break-words text-left">{alvo.descricao}</SheetTitle></SheetHeader>
          <div className="space-y-1 text-sm">
            <p className="break-words font-semibold">{planoAlvo?.titulo}</p>
            <p className="break-words text-muted-foreground">{planoAlvo?.cliente_nome}{planoAlvo?.contrato ? ` · Contrato ${planoAlvo.contrato}` : ""}</p>
            {ondeAtividade(alvo) && <p className="flex items-start gap-1"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 break-words">{ondeAtividade(alvo)}</span></p>}
            {alvo.equipamento_nome && <p>Equipamento: <b>{alvo.equipamento_nome}</b></p>}
            {alvo.os_id && <p>Ordem de Serviço Preventiva: <b>OS {alvo.os_numero}</b> — será concluída com esta execução.</p>}
            <p>{alvo.tipo} · {alvo.periodicidade} · Prioridade {alvo.prioridade} · Próxima: {exibirDataPlm(alvo.proxima_execucao || "")}</p>
            {alvo.observacoes && <p className="whitespace-pre-wrap break-words rounded-lg bg-muted p-3">{alvo.observacoes}</p>}
          </div>

          {!podeExecutar ? <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Seu perfil não permite registrar a execução.</p> : <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="plm-data">Data da execução *</Label><Input id="plm-data" className="h-11" type="date" value={data} disabled={busy} onChange={e => setData(e.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="plm-conformidade">Conformidade (%) *</Label><Input id="plm-conformidade" className="h-11" type="number" min={0} max={100} value={conformidade} disabled={busy} onChange={e => setConformidade(e.target.value)} /></div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="plm-responsavel">Responsável pela execução *</Label>
              {semVinculados ? (
                <>
                  <Input id="plm-responsavel" className="h-11" value={responsavel} disabled={busy} onChange={e => setResponsavel(e.target.value)} placeholder="Digite o nome do responsável" />
                  <p className="text-xs text-muted-foreground">Nenhum funcionário vinculado a este cliente; informe o nome.</p>
                </>
              ) : (
                <BuscaSelect value={responsavel} onValueChange={setResponsavel} options={responsaveis} disabled={busy} label="Responsável pela execução"
                  placeholder="Selecione o funcionário" placeholderBusca="Digite o nome..." className="min-h-11" />
              )}
            </div>

            {Boolean(alvo.checklist?.length) && <fieldset className="space-y-2"><legend className="mb-2 text-sm font-semibold">Checklist ({checks.length}/{alvo.checklist.length})</legend>
              {alvo.checklist.map(item => <label key={item.id} className="flex min-h-11 items-start gap-3 rounded-lg border p-3">
                <Checkbox className="mt-0.5" disabled={busy} checked={checks.includes(item.id)} onCheckedChange={v => setChecks(prev => v === true ? [...prev, item.id] : prev.filter(id => id !== item.id))} />
                <span className="min-w-0 break-words text-sm">{item.descricao}</span>
              </label>)}
            </fieldset>}

            {itensExec.length > 0 && <div className="space-y-2">
              <p className="text-sm font-semibold">Quantidades executadas</p>
              {itensExec.map(i => <div key={i.id} className="space-y-2 rounded-lg border p-3">
                <p className="break-words text-sm"><span className="font-mono text-xs font-semibold">{i.codigo}</span> — {i.descricao}</p>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <p className="min-w-0 text-xs text-muted-foreground">{brl(i.valorUnitario)} / {i.unidade || "un"} · Prevista: {i.quantidade.toLocaleString("pt-BR")}<br /><span className="font-semibold text-foreground">{brl(i.valorTotal)}</span></p>
                  <Input inputMode="decimal" className="h-11 w-24 shrink-0 text-right" disabled={busy} aria-label={`Quantidade executada de ${i.codigo}`}
                    value={qtds[i.id] ?? ""} onChange={e => setQtds(prev => ({ ...prev, [i.id]: e.target.value }))} />
                </div>
              </div>)}
              <ResumoValores resumo={resumo} />
            </div>}

            <div>
              <p className="mb-2 text-sm font-semibold">Fotos ({fotos.length}/{MAX_FOTOS})</p>
              <div className="grid grid-cols-3 gap-2">
                {fotos.map(f => <div key={f.id} className="relative aspect-square overflow-hidden rounded-lg border">
                  <img src={f.url} alt="Foto da execução" className="h-full w-full object-cover" />
                  <button type="button" aria-label="Remover foto" disabled={busy} onClick={() => setFotos(prev => prev.filter(x => x.id !== f.id))} className="absolute right-1 top-1 rounded-full bg-destructive p-1 text-destructive-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>)}
                {fotos.length < MAX_FOTOS && <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-xs text-muted-foreground">
                  {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}Tirar foto
                  <input type="file" accept="image/*" capture="environment" className="hidden" disabled={busy} onChange={e => { void enviarFoto(e.target.files?.[0]); e.target.value = ""; }} />
                </label>}
              </div>
            </div>

            <div className="space-y-1"><Label htmlFor="plm-observacoes">Descrição do serviço executado</Label><Textarea id="plm-observacoes" rows={4} value={observacoes} disabled={busy} placeholder="O que foi feito..." onChange={e => setObservacoes(e.target.value)} /></div>

            <Button className="h-14 w-full text-base" disabled={busy} onClick={concluir}>
              {busy ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <CheckCircle2 className="mr-2 h-5 w-5" />}Concluir execução
            </Button>
          </>}
        </div>}
      </SheetContent>
    </Sheet>
  </div>;
}
