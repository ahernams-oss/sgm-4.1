import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileCheck2, Lock, RotateCcw, Search, Unlock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { toast } from "sonner";
import { registrarAuditoria } from "@/lib/auditoria";
import { exibirData } from "@/lib/exibirData";
import {
  SITUACOES_RECADASTRAMENTO, campanhaAceitaEnvio, hojeBrasil, rotuloSituacaoRecadastramento, situacaoRecadastramento,
  type CampanhaRecadastramento, type ResumoEnvioRecadastramento, type SituacaoRecadastramento,
} from "@/lib/recadastramentoFuncionarios";
import { RecadastramentoDocumentos } from "./RecadastramentoDocumentos";

interface FuncionarioLista { id: string; nome: string; clienteId: string; status: string }
type Resumo = ResumoEnvioRecadastramento & { funcionario_id: string; concluido_em: string | null };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const COR: Record<SituacaoRecadastramento, string> = {
  nao_iniciado: "bg-muted text-muted-foreground",
  em_andamento: "bg-secondary text-secondary-foreground",
  pendencia: "bg-destructive/10 text-destructive",
  aguardando: "bg-accent text-accent-foreground",
  aprovado: "bg-primary/10 text-primary",
};

/** Painel do recadastramento: abre e encerra a campanha, acompanha os envios e confere os documentos. */
export default function RecadastramentoDialog({ open, onOpenChange, funcionarios, clientes, podeGerenciar, podeConferir, usuarioNome }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  funcionarios: FuncionarioLista[]; clientes: { id: string; nome: string }[];
  podeGerenciar: boolean; podeConferir: boolean; usuarioNome: string;
}) {
  const [titulo, setTitulo] = useState("");
  const [prazo, setPrazo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false);
  const [busca, setBusca] = useState("");
  const [cliente, setCliente] = useState("todos");
  const [situacao, setSituacao] = useState("todas");
  const [pagina, setPagina] = useState(1);
  const [detalhe, setDetalhe] = useState<FuncionarioLista | null>(null);

  const campanhaQ = useQuery({
    enabled: open,
    queryKey: ["funcionarios_recadastramento"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("funcionarios_recadastramento")
        .select("id, titulo, prazo, status, aberta_por, aberta_em, encerrada_por, encerrada_em")
        .order("aberta_em", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return (data ?? null) as CampanhaRecadastramento | null;
    },
  });
  const campanha = campanhaQ.data ?? null;
  const aberta = campanha?.status === "aberta";
  const recebendo = campanhaAceitaEnvio(campanha, hojeBrasil());

  const resumoQ = useQuery({
    enabled: open && !!campanha,
    queryKey: ["funcionarios_recadastramento_resumo", campanha?.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("recad_resumo", { _campanha: campanha?.id });
      if (error) throw error;
      return (Array.isArray(data) ? data : []) as Resumo[];
    },
  });
  const porFuncionario = useMemo(() => new Map((resumoQ.data ?? []).map(r => [r.funcionario_id, r])), [resumoQ.data]);
  const nomeCliente = useMemo(() => new Map(clientes.map(c => [c.id, c.nome])), [clientes]);

  // A campanha vale para os ativos; inativo só aparece se chegou a enviar algo.
  const linhas = useMemo(() => funcionarios
    .filter(f => f.status !== "Inativo" || porFuncionario.has(f.id))
    .map(f => ({ f, resumo: porFuncionario.get(f.id) ?? null, situacao: situacaoRecadastramento(porFuncionario.get(f.id)) }))
    .sort((a, b) => a.f.nome.localeCompare(b.f.nome, "pt-BR")), [funcionarios, porFuncionario]);
  const contagem = useMemo(() => {
    const c = new Map<SituacaoRecadastramento, number>();
    for (const l of linhas) c.set(l.situacao, (c.get(l.situacao) ?? 0) + 1);
    return c;
  }, [linhas]);
  const filtradas = useMemo(() => linhas.filter(l =>
    (cliente === "todos" || l.f.clienteId === cliente)
    && (situacao === "todas" || l.situacao === situacao)
    && (!busca.trim() || norm(l.f.nome).includes(norm(busca.trim())))), [linhas, cliente, situacao, busca]);
  const { paginated, safePage } = paginate(filtradas, pagina, 10);

  const abrirCampanha = async () => {
    if (!titulo.trim()) { toast.error("Informe um nome para o recadastramento."); return; }
    if (prazo && prazo < hojeBrasil()) { toast.error("O prazo não pode ser uma data passada."); return; }
    setSalvando(true);
    try {
      const { data, error } = await (supabase as any).from("funcionarios_recadastramento")
        .insert({ titulo: titulo.trim(), prazo: prazo || null, aberta_por: usuarioNome || null }).select("id");
      if (error || !data?.length) { toast.error("Não foi possível abrir o recadastramento. Verifique sua permissão."); return; }
      registrarAuditoria({ modulo: "funcionarios_recadastramento", acao: "create", entidadeId: data[0].id, dadosDepois: { titulo: titulo.trim(), prazo: prazo || null } });
      toast.success("Recadastramento aberto. Os funcionários já podem enviar pelo portal.");
      setTitulo(""); setPrazo("");
      await campanhaQ.refetch();
    } finally { setSalvando(false); }
  };

  const encerrar = async () => {
    if (!campanha) return;
    setSalvando(true);
    try {
      const { data, error } = await (supabase as any).from("funcionarios_recadastramento")
        .update({ status: "encerrada", encerrada_por: usuarioNome || null }).eq("id", campanha.id).eq("status", "aberta").select("id");
      if (error || !data?.length) { toast.error("Não foi possível encerrar o recadastramento. Verifique sua permissão."); return; }
      registrarAuditoria({ modulo: "funcionarios_recadastramento", acao: "update", entidadeId: campanha.id, dadosDepois: { status: "encerrada" } });
      toast.success("Recadastramento encerrado. O envio foi travado para todos.");
      await campanhaQ.refetch();
    } finally { setSalvando(false); setConfirmarEncerrar(false); }
  };

  const reabrir = async (f: FuncionarioLista) => {
    if (!campanha) return;
    const { data, error } = await (supabase as any).from("funcionarios_recadastramento_envios")
      .update({ status: "em_andamento", concluido_em: null, reaberto_por: usuarioNome || null, reaberto_em: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("campanha_id", campanha.id).eq("funcionario_id", f.id).select("id");
    if (error || !data?.length) { toast.error("Não foi possível reabrir o envio. Verifique sua permissão."); return; }
    registrarAuditoria({ modulo: "funcionarios_recadastramento", acao: "update", entidadeId: data[0].id, dadosDepois: { reaberto: true, funcionario_id: f.id } });
    toast.success(`Envio de ${f.nome} reaberto.`);
    await resumoQ.refetch();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><FileCheck2 className="h-5 w-5 text-primary" />Recadastramento de funcionários</DialogTitle></DialogHeader>

        {campanhaQ.isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {campanhaQ.isError && (
          <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível carregar o recadastramento.
            <Button size="sm" variant="outline" onClick={() => campanhaQ.refetch()}>Tentar novamente</Button>
          </div>
        )}

        {campanhaQ.isSuccess && (
          <div className="rounded-md border p-4 space-y-3" data-testid="recad-campanha">
            {campanha ? (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="font-semibold">{campanha.titulo}</div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${recebendo ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                      {recebendo ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {recebendo ? "Envio liberado" : aberta ? "Prazo encerrado — envio travado" : "Encerrado — envio travado"}
                    </span>
                    <span className="text-muted-foreground">Prazo: {campanha.prazo ? exibirData(campanha.prazo) : "sem prazo"}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Aberto{campanha.aberta_por ? ` por ${campanha.aberta_por}` : ""}{campanha.aberta_em ? ` em ${new Date(campanha.aberta_em).toLocaleDateString("pt-BR")}` : ""}
                    {!aberta && campanha.encerrada_em ? ` · Encerrado${campanha.encerrada_por ? ` por ${campanha.encerrada_por}` : ""} em ${new Date(campanha.encerrada_em).toLocaleDateString("pt-BR")}` : ""}
                  </div>
                </div>
                {aberta && podeGerenciar && (
                  <Button variant="destructive" disabled={salvando} onClick={() => setConfirmarEncerrar(true)}><Lock className="mr-2 h-4 w-4" />Encerrar e travar envio</Button>
                )}
              </div>
            ) : <p className="text-sm text-muted-foreground">Nenhum recadastramento foi aberto ainda.</p>}

            {!aberta && (podeGerenciar ? (
              <div className="grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
                <div><Label htmlFor="recad-titulo">Nome do novo recadastramento *</Label><Input id="recad-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder="Ex: Recadastramento 2027" /></div>
                <div><Label htmlFor="recad-prazo">Prazo (opcional)</Label><Input id="recad-prazo" type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></div>
                <Button disabled={salvando} onClick={() => void abrirCampanha()}><Unlock className="mr-2 h-4 w-4" />{salvando ? "Abrindo..." : "Liberar envio para todos"}</Button>
              </div>
            ) : (
              <p className="border-t pt-3 text-xs text-muted-foreground">Abrir ou encerrar o recadastramento depende da permissão "Pode Liberar/Encerrar Recadastramento" no perfil.</p>
            ))}
          </div>
        )}

        {campanha && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
              {SITUACOES_RECADASTRAMENTO.map(s => (
                <span key={s.value} className={`rounded-full px-2 py-1 ${COR[s.value]}`}>{s.label}: {contagem.get(s.value) ?? 0}</span>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="pl-8" placeholder="Buscar funcionário" aria-label="Buscar funcionário" value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }} />
              </div>
              <Select value={cliente} onValueChange={(v) => { setCliente(v); setPagina(1); }}>
                <SelectTrigger aria-label="Filtrar por cliente"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os clientes</SelectItem>
                  {clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={situacao} onValueChange={(v) => { setSituacao(v); setPagina(1); }}>
                <SelectTrigger aria-label="Filtrar por situação"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as situações</SelectItem>
                  {SITUACOES_RECADASTRAMENTO.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {resumoQ.isError && (
              <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
                Não foi possível carregar os envios.
                <Button size="sm" variant="outline" onClick={() => resumoQ.refetch()}>Tentar novamente</Button>
              </div>
            )}
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Funcionário</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="text-center">Documentos</TableHead>
                    <TableHead className="text-center">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.length === 0 && <TableRow><TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">Nenhum funcionário encontrado com esses filtros.</TableCell></TableRow>}
                  {paginated.map(({ f, resumo, situacao: s }) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium">{f.nome}</TableCell>
                      <TableCell>{nomeCliente.get(f.clienteId) ?? "—"}</TableCell>
                      <TableCell><span className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${COR[s]}`}>{rotuloSituacaoRecadastramento(s)}</span></TableCell>
                      <TableCell className="text-center">{resumo ? `${resumo.aprovados}/${resumo.total} aprovados` : "—"}</TableCell>
                      <TableCell className="text-center whitespace-nowrap">
                        <Button size="sm" variant="ghost" disabled={!resumo} onClick={() => setDetalhe(f)}>Ver documentos</Button>
                        {podeGerenciar && recebendo && resumo?.status === "concluido" && (
                          <Button size="sm" variant="ghost" onClick={() => void reabrir(f)} title="Permite que o funcionário envie novamente"><RotateCcw className="mr-1 h-4 w-4" />Reabrir envio</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <PaginationControls currentPage={safePage} totalItems={filtradas.length} onPageChange={setPagina} pageSize={10} />
          </div>
        )}

        <Dialog open={!!detalhe} onOpenChange={(v) => { if (!v) setDetalhe(null); }}>
          <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Documentos de {detalhe?.nome}</DialogTitle></DialogHeader>
            <RecadastramentoDocumentos funcionarioId={detalhe?.id} campanhaId={campanha?.id} podeConferir={podeConferir} revisor={usuarioNome} onConferido={() => void resumoQ.refetch()} />
          </DialogContent>
        </Dialog>

        <AlertDialog open={confirmarEncerrar} onOpenChange={(v) => { if (!salvando) setConfirmarEncerrar(v); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Encerrar o recadastramento?</AlertDialogTitle>
              <AlertDialogDescription>
                O envio de documentos será travado para todos os funcionários, inclusive para quem ainda não concluiu. Um recadastramento encerrado não é reaberto; para liberar de novo, será preciso abrir um novo.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={salvando}>Cancelar</AlertDialogCancel>
              <AlertDialogAction disabled={salvando} onClick={(e) => { e.preventDefault(); void encerrar(); }}>{salvando ? "Encerrando..." : "Encerrar e travar"}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
