import { useState, useMemo, useEffect } from "react";
import { periodoContasPagar, venceNoPeriodo } from "@/lib/periodoContasPagar";
import { ensureLoadGate, setLoadGate, clearLoadGate } from "@/lib/providerGate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableFilter } from "@/components/SearchableFilter";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, CheckCircle2, AlertCircle, Paperclip, X, Filter, Undo2, Ban, LockOpen, RefreshCw, CalendarClock } from "lucide-react";
import { useDashboardRefresh } from "@/hooks/useDashboardRefresh";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useFinanceiro, formatBRL, formatDate, isVencida, ContaPagar, RateioCentroCusto } from "@/contexts/FinanceiroContext";
import { useClientes } from "@/contexts/ClientesContext";
import { DoubleConfirmDelete, useDoubleConfirmDelete } from "@/components/DoubleConfirmDelete";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import BaixaDialog from "@/components/financeiro/BaixaDialog";
import EstornoCancelamentoDialog from "@/components/financeiro/EstornoCancelamentoDialog";
import SupervisorPasswordDialog from "@/components/financeiro/SupervisorPasswordDialog";
import ProrrogarTituloDialog from "@/components/financeiro/ProrrogarTituloDialog";
import { podeProrrogarTitulo } from "@/lib/prorrogacaoTitulo";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { usePermissao } from "@/hooks/usePermissao";
import { useNavigate } from "@/lib/router-compat";
import { usePedidoCompra } from "@/contexts/PedidoCompraContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { centrosCustoDoTitulo, chaveCentroCusto } from "@/lib/centroCustoCompras";
import { gerarContasPagarDePC } from "@/lib/financeiroFromPC";

const empty = {
  descricao: "", fornecedor_id: null as string | null, fornecedor_nome: "",
  valor_total: "", data_emissao: "", data_vencimento: "",
  conta_bancaria_id: null as string | null, plano_conta_id: null as string | null,
  centro_custo_id: null as string | null, parcela_num: 1, parcela_total: 1,
  observacao: "", origem: "manual",
  anexo_url: "" as string, anexo_nome: "" as string,
};

export default function ContasPagar() {
  ensureLoadGate("Financeiro");
  const { contasPagar, planoContas, centrosCusto, contasBancarias, addContaPagar, updateContaPagar, deleteContaPagar, rateiosPagar, saveRateioPagar } = useFinanceiro();
  const { clientes } = useClientes();
  const fornecedores = useMemo(() => clientes.filter(c => c.tipo === "Fornecedor"), [clientes]);
  const navigate = useNavigate();
  const { pedidos: pedidosCompra } = usePedidoCompra();
  const { requisicoes: requisicoesCompra } = useRequisicaoCompras();
  const qcRefresh = useQueryClient();
  const { lastUpdated, isRefreshing, refresh } = useDashboardRefresh(async () => {
    await Promise.all([
      qcRefresh.invalidateQueries({ queryKey: ["fin_contas_pagar"] }),
      qcRefresh.invalidateQueries({ queryKey: ["fin_lancamentos"] }),
    ]);
  }, 30 * 60 * 1000);

  // Gera automaticamente as contas das OCs emitidas que ainda não têm lançamento
  useEffect(() => {
    if (!pedidosCompra.length) return;
    let cancel = false;
    (async () => {
      const { data } = await (supabase as any).from("fin_contas_pagar").select("pedido_compra_id").not("pedido_compra_id", "is", null);
      const comConta = new Set((data || []).map((r: any) => r.pedido_compra_id));
      const faltando = pedidosCompra.filter(p => !comConta.has(p.id) && !["Cancelado", "Pendente"].includes(p.status as string) && (p.valorTotal || 0) > 0);
      let n = 0;
      for (const p of faltando) { if (cancel) return; n += await gerarContasPagarDePC(p as any, { silent: true }); }
      if (n > 0) { qcRefresh.invalidateQueries({ queryKey: ["fin_contas_pagar"] }); toast.success(`${n} lançamento(s) de Ordens de Compra sincronizado(s).`); }
    })();
    return () => { cancel = true; };
  }, [pedidosCompra]);

  // Sincronização em tempo real: OC emitida/alterada ou conta criada/alterada
  useEffect(() => {
    let timer: number | undefined;
    const sync = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        qcRefresh.invalidateQueries({ queryKey: ["fin_contas_pagar"] });
        qcRefresh.invalidateQueries({ queryKey: ["pedidos_compra"] });
      }, 800);
    };
    const channel = supabase
      .channel("contas_pagar_sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "fin_contas_pagar" }, sync)
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos_compra" }, sync)
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [qcRefresh]);
  const { tem } = usePermissao();
  const podeCriar = tem("financeiro.contas_pagar.criar");
  const podeEditar = tem("financeiro.contas_pagar.editar");
  const podeExcluir = tem("financeiro.contas_pagar.excluir");
  const podeBaixar = tem("financeiro.contas_pagar.baixar");
  const podeLiberarBloqueio = tem("financeiro.contas_pagar.liberar_bloqueio");
  const { usuarioLogado } = useAuth();
  const qc = useQueryClient();
  const [liberaConta, setLiberaConta] = useState<ContaPagar | null>(null);
  const [liberaMotivo, setLiberaMotivo] = useState("");
  const [liberando, setLiberando] = useState(false);

  const liberarPagamento = async () => {
    if (!liberaConta) return;
    if (liberaMotivo.trim().length < 10) { toast.error("Informe o motivo da liberação (mínimo de 10 caracteres)."); return; }
    setLiberando(true);
    try {
      const usuario = usuarioLogado?.nome || usuarioLogado?.email || "Usuário";
      const registro = `${(liberaConta as any).motivo_bloqueio || ""} | LIBERADO em ${new Date().toLocaleString("pt-BR")} por ${usuario}: ${liberaMotivo.trim()}`;
      const { error } = await (supabase as any).from("fin_contas_pagar")
        .update({ bloqueado_pagamento: false, motivo_bloqueio: registro })
        .eq("id", liberaConta.id);
      if (error) throw error;
      toast.success("Pagamento liberado. A conta voltou à situação normal e já pode ser baixada.");
      setLiberaConta(null); setLiberaMotivo("");
      qc.invalidateQueries({ queryKey: ["fin_contas_pagar"] });
    } catch (e: any) {
      toast.error(e?.message || "Erro ao liberar pagamento.");
    } finally { setLiberando(false); }
  };
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [usarRateio, setUsarRateio] = useState(false);
  const [rateio, setRateio] = useState<{ centro_custo_id: string | null; percentual: string }[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<string>("todos");
  const [busca, setBusca] = useState("");
  const [fFornecedor, setFFornecedor] = useState<string>("todos");
  const [fPlanoConta, setFPlanoConta] = useState<string>("todos");
  const [fCentroCusto, setFCentroCusto] = useState<string>("todos");
  const [fContaBanc, setFContaBanc] = useState<string>("todos");
  const [fDataIni, setFDataIni] = useState<string>("");
  const [fDataFim, setFDataFim] = useState<string>("");
  const [fValorMin, setFValorMin] = useState<string>("");
  const [fValorMax, setFValorMax] = useState<string>("");
  const FILTERS_KEY = "filtros_contas_pagar";
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [baixaConta, setBaixaConta] = useState<ContaPagar | null>(null);
  const [estornoConta, setEstornoConta] = useState<{ conta: ContaPagar; acao: "estornar" | "cancelar" } | null>(null);
  const [supervPending, setSupervPending] = useState<ContaPagar | null>(null);
  const [prorrogarConta, setProrrogarConta] = useState<ContaPagar | null>(null);
  const [uploading, setUploading] = useState(false);
  const { deleteId, requestDelete, cancelDelete } = useDoubleConfirmDelete();

  // Carrega filtros salvos
  useEffect(() => {
    try {
      const raw = localStorage.getItem(FILTERS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      setFiltroStatus(p.filtroStatus ?? "todos");
      setBusca(p.busca ?? "");
      setFFornecedor(p.fFornecedor ?? "todos");
      setFPlanoConta(p.fPlanoConta ?? "todos");
      setFCentroCusto(p.fCentroCusto ?? "todos");
      setFContaBanc(p.fContaBanc ?? "todos");
      setFDataIni(p.fDataIni ?? "");
      setFDataFim(p.fDataFim ?? "");
      setFValorMin(p.fValorMin ?? "");
      setFValorMax(p.fValorMax ?? "");
    } catch { /* ignore */ }
  }, []);
  // Persiste
  useEffect(() => {
    try {
      localStorage.setItem(FILTERS_KEY, JSON.stringify({
        filtroStatus, busca, fFornecedor, fPlanoConta, fCentroCusto, fContaBanc,
        fDataIni, fDataFim, fValorMin, fValorMax,
      }));
    } catch { /* ignore */ }
  }, [filtroStatus, busca, fFornecedor, fPlanoConta, fCentroCusto, fContaBanc, fDataIni, fDataFim, fValorMin, fValorMax]);

  const limparFiltros = () => {
    setFiltroStatus("todos"); setBusca("");
    setFFornecedor("todos"); setFPlanoConta("todos"); setFCentroCusto("todos"); setFContaBanc("todos");
    setFDataIni(""); setFDataFim(""); setFValorMin(""); setFValorMax("");
    setPage(1);
  };

  const hasFiltros = filtroStatus !== "todos" || busca || fFornecedor !== "todos" ||
    fPlanoConta !== "todos" || fCentroCusto !== "todos" || fContaBanc !== "todos" ||
    fDataIni || fDataFim || fValorMin || fValorMax;

  // Contas a Pagar carrega sem exigir filtro; sem data informada vale o mês atual.
  useEffect(() => {
    setLoadGate("Financeiro", true);
    return () => clearLoadGate("Financeiro");
  }, []);
  const periodo = useMemo(() => periodoContasPagar(fDataIni, fDataFim), [fDataIni, fDataFim]);

  const handleUploadAnexo = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) { toast.error("Arquivo deve ter até 10MB."); return; }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `cp/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("financeiro-anexos").upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from("financeiro-anexos").getPublicUrl(path);
      setForm((f: any) => ({ ...f, anexo_url: data.publicUrl, anexo_nome: file.name }));
      toast.success("Anexo enviado!");
    } catch (e: any) {
      toast.error("Falha no upload: " + (e.message || e));
    } finally {
      setUploading(false);
    }
  };

  const montarRateio = (valorConta: number) => {
    // Converte os percentuais em valores; o último centro absorve a diferença de arredondamento.
    const itens = rateio.map((r) => ({
      centro_custo_id: r.centro_custo_id as string,
      percentual: parseFloat(String(r.percentual).replace(",", ".")) || 0,
      valor: 0,
    }));
    let acumulado = 0;
    itens.forEach((it, idx) => {
      if (idx === itens.length - 1) it.valor = +(valorConta - acumulado).toFixed(2);
      else { it.valor = +(valorConta * it.percentual / 100).toFixed(2); acumulado += it.valor; }
    });
    return itens;
  };

  const handleSave = async () => {
    if (editingId ? !podeEditar : !podeCriar) { toast.error("Você não possui permissão para esta ação."); return; }
    if (!form.descricao || !form.data_vencimento || !form.valor_total) {
      toast.error("Preencha descrição, vencimento e valor."); return;
    }
    const valor = parseFloat(String(form.valor_total).replace(",", "."));
    if (usarRateio) {
      const validos = rateio.filter(r => r.centro_custo_id);
      if (validos.length < 2) { toast.error("O rateio precisa de pelo menos 2 centros de custo."); return; }
      const soma = validos.reduce((s, r) => s + (parseFloat(String(r.percentual).replace(",", ".")) || 0), 0);
      if (Math.abs(soma - 100) > 0.01) { toast.error(`O rateio deve fechar em 100%. Soma atual: ${soma.toFixed(2)}%.`); return; }
      const ids = validos.map(r => r.centro_custo_id);
      if (new Set(ids).size !== ids.length) { toast.error("Há centros de custo repetidos no rateio."); return; }
    }
    const total = Number(form.parcela_total) || 1;
    const fornecedor = fornecedores.find(f => f.id === form.fornecedor_id);
    const baseRow = {
      ...form,
      valor_total: valor,
      valor_pago: 0,
      status: "aberta",
      fornecedor_nome: fornecedor?.nome || form.fornecedor_nome || "",
      centro_custo_id: usarRateio ? null : form.centro_custo_id,
    };
    if (editingId) {
      await updateContaPagar(editingId, baseRow);
      await saveRateioPagar(editingId, usarRateio ? montarRateio(valor) : []);
      toast.success("Conta atualizada!");
    } else if (total > 1) {
      // Gerar parcelas
      const valorParcela = +(valor / total).toFixed(2);
      const venc = new Date(form.data_vencimento + "T00:00:00");
      for (let i = 1; i <= total; i++) {
        const v = new Date(venc); v.setMonth(v.getMonth() + (i - 1));
        const valorParc = i === total ? +(valor - valorParcela * (total - 1)).toFixed(2) : valorParcela;
        const criada = await addContaPagar({
          ...baseRow,
          valor_total: valorParc,
          parcela_num: i,
          parcela_total: total,
          data_vencimento: v.toISOString().slice(0, 10),
          descricao: `${baseRow.descricao} (${i}/${total})`,
        } as any);
        if (usarRateio && criada?.id) await saveRateioPagar(criada.id, montarRateio(valorParc));
      }
      toast.success(`${total} parcelas criadas!`);
    } else {
      const criada = await addContaPagar(baseRow as any);
      if (usarRateio && criada?.id) await saveRateioPagar(criada.id, montarRateio(valor));
      toast.success("Conta a pagar criada!");
    }
    setForm(empty); setEditingId(null); setUsarRateio(false); setRateio([]);
  };

  // Centros de custo de cada título: o da Ordem de Compra primeiro, depois os do próprio título e do rateio.
  const centrosPorTitulo = useMemo(() => {
    const pedidosPorId = new Map(pedidosCompra.map(p => [p.id, p]));
    const requisicoesPorId = new Map(requisicoesCompra.map(r => [r.id, r]));
    const nomeCentro = (id: string | null | undefined) => centrosCusto.find(cc => cc.id === id)?.nome;
    const mapa = new Map<string, string[]>();
    for (const c of contasPagar) {
      const pcId = (c as any).pedido_compra_id as string | null | undefined;
      const oc = pcId ? pedidosPorId.get(pcId) : undefined;
      const requisicao = oc ? requisicoesPorId.get(oc.requisicaoId) : undefined;
      mapa.set(c.id, centrosCustoDoTitulo(requisicao, [
        nomeCentro(c.centro_custo_id),
        ...rateiosPagar.filter(r => r.conta_pagar_id === c.id).map(r => nomeCentro(r.centro_custo_id)),
      ]));
    }
    return mapa;
  }, [contasPagar, pedidosCompra, requisicoesCompra, centrosCusto, rateiosPagar]);

  const opcoesCentroCusto = useMemo(() => {
    const opcoes = new Map<string, string>();
    for (const nomes of centrosPorTitulo.values()) {
      for (const nome of nomes) {
        const chave = chaveCentroCusto(nome);
        if (!opcoes.has(chave)) opcoes.set(chave, nome);
      }
    }
    return Array.from(opcoes, ([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true }));
  }, [centrosPorTitulo]);

  const filtradas = useMemo(() => {
    const vmin = fValorMin ? parseFloat(fValorMin.replace(",", ".")) : null;
    const vmax = fValorMax ? parseFloat(fValorMax.replace(",", ".")) : null;
    return contasPagar.filter((c) => {
      if (busca && !c.descricao.toLowerCase().includes(busca.toLowerCase()) && !(c.fornecedor_nome || "").toLowerCase().includes(busca.toLowerCase())) return false;
      if (filtroStatus !== "todos") {
        if (filtroStatus === "vencida") { if (!isVencida(c)) return false; }
        else if (c.status !== filtroStatus) return false;
      }
      if (fFornecedor !== "todos") {
        if (fFornecedor.startsWith("nome:")) { if ((c.fornecedor_nome || "") !== fFornecedor.slice(5)) return false; }
        else if (c.fornecedor_id !== fFornecedor) return false;
      }
      if (fPlanoConta !== "todos" && c.plano_conta_id !== fPlanoConta) return false;
      if (fCentroCusto !== "todos" && c.centro_custo_id !== fCentroCusto &&
          !rateiosPagar.some(r => r.conta_pagar_id === c.id && r.centro_custo_id === fCentroCusto) &&
          !(centrosPorTitulo.get(c.id) ?? []).some(nome => chaveCentroCusto(nome) === fCentroCusto)) return false;
      if (fContaBanc !== "todos" && c.conta_bancaria_id !== fContaBanc) return false;
      if (!venceNoPeriodo(c.data_vencimento, periodo)) return false;
      if (vmin !== null && Number(c.valor_total) < vmin) return false;
      if (vmax !== null && Number(c.valor_total) > vmax) return false;
      return true;
    }).sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento));
  }, [contasPagar, rateiosPagar, centrosPorTitulo, busca, filtroStatus, fFornecedor, fPlanoConta, fCentroCusto, fContaBanc, periodo, fValorMin, fValorMax]);

  const { paginated, totalPages } = paginate(filtradas, page, pageSize);
  const totais = useMemo(() => ({
    total: filtradas.reduce((s, c) => s + Number(c.valor_total), 0),
    pago: filtradas.reduce((s, c) => s + Number(c.valor_pago), 0),
  }), [filtradas]);

  const statusBadge = (c: ContaPagar) => {
    if (isVencida(c)) return <Badge variant="destructive">Vencida</Badge>;
    if (c.status === "paga") return <Badge className="bg-emerald-600">Paga</Badge>;
    if (c.status === "parcial") return <Badge className="bg-amber-600">Parcial</Badge>;
    if (c.status === "cancelada") return <Badge variant="secondary">Cancelada</Badge>;
    return <Badge variant="outline">Aberta</Badge>;
  };

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-serif font-semibold">Contas a Pagar</h1>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Atualizado às {lastUpdated.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · automático a cada 30 min
          </span>
          <Button size="sm" variant="outline" onClick={() => { void refresh().then(() => toast.success("Contas a pagar atualizadas")); }} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-1 ${isRefreshing ? "animate-spin" : ""}`} /> Atualizar
          </Button>
        </div>
      </div>

      {(podeCriar || (editingId && podeEditar)) && (
      <Card>
        <CardHeader><CardTitle className="text-base">{editingId ? "Editar conta" : "Nova conta a pagar"}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
          <Input placeholder="Descrição *" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} className="md:col-span-2" />
          <Select value={form.fornecedor_id || "none"} onValueChange={(v) => setForm({ ...form, fornecedor_id: v === "none" ? null : v })}>
            <SelectTrigger><SelectValue placeholder="Fornecedor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              {fornecedores.map(f => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input placeholder="Valor *" value={form.valor_total} onChange={(e) => setForm({ ...form, valor_total: e.target.value })} />
          <Input type="date" value={form.data_emissao} onChange={(e) => setForm({ ...form, data_emissao: e.target.value })} placeholder="Emissão" />
          <Input type="date" value={form.data_vencimento} onChange={(e) => setForm({ ...form, data_vencimento: e.target.value })} placeholder="Vencimento *" />
          <Input type="number" min={1} value={form.parcela_total} onChange={(e) => setForm({ ...form, parcela_total: Number(e.target.value) })} placeholder="Nº Parcelas" disabled={!!editingId} />
          <Select value={form.plano_conta_id || "none"} onValueChange={(v) => setForm({ ...form, plano_conta_id: v === "none" ? null : v })}>
            <SelectTrigger><SelectValue placeholder="Categoria DRE" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              {planoContas.filter(p => p.tipo === "despesa" && p.ativo).map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          {!usarRateio && (
            <Select value={form.centro_custo_id || "none"} onValueChange={(v) => setForm({ ...form, centro_custo_id: v === "none" ? null : v })}>
              <SelectTrigger><SelectValue placeholder="Centro de custo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {centrosCusto.filter(c => c.ativo).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={usarRateio ? "default" : "outline"}
              size="sm"
              onClick={() => {
                if (usarRateio) { setUsarRateio(false); setRateio([]); }
                else { setUsarRateio(true); setRateio([{ centro_custo_id: null, percentual: "" }, { centro_custo_id: null, percentual: "" }]); }
              }}
            >
              <Plus className="h-4 w-4 mr-1" />{usarRateio ? "Remover rateio" : "Ratear entre centros de custo"}
            </Button>
          </div>
          {usarRateio && (
            <div className="md:col-span-2 lg:col-span-4 space-y-2 rounded-md border p-3">
              <p className="text-xs text-muted-foreground">
                Distribua o valor entre os centros de custo. A soma dos percentuais deve fechar em 100%.
              </p>
              {rateio.map((r, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Select value={r.centro_custo_id || "none"} onValueChange={(v) => setRateio(rateio.map((x, i) => i === idx ? { ...x, centro_custo_id: v === "none" ? null : v } : x))}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder="Centro de custo" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">—</SelectItem>
                      {centrosCusto.filter(c => c.ativo).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input
                    className="w-28"
                    placeholder="%"
                    value={r.percentual}
                    onChange={(e) => setRateio(rateio.map((x, i) => i === idx ? { ...x, percentual: e.target.value } : x))}
                  />
                  <Button type="button" size="sm" variant="ghost" onClick={() => setRateio(rateio.filter((_, i) => i !== idx))} disabled={rateio.length <= 2}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <Button type="button" size="sm" variant="outline" onClick={() => setRateio([...rateio, { centro_custo_id: null, percentual: "" }])}>
                  <Plus className="h-4 w-4 mr-1" />Adicionar centro
                </Button>
                <span className="text-xs tabular-nums text-muted-foreground">
                  Soma: {rateio.reduce((s, r) => s + (parseFloat(String(r.percentual).replace(",", ".")) || 0), 0).toFixed(2)}%
                </span>
              </div>
            </div>
          )}
          <Select value={form.conta_bancaria_id || "none"} onValueChange={(v) => setForm({ ...form, conta_bancaria_id: v === "none" ? null : v })}>
            <SelectTrigger><SelectValue placeholder="Conta bancária" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              {contasBancarias.filter(c => c.ativo).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input placeholder="Observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} className="md:col-span-2 lg:col-span-2" />
          <div className="md:col-span-1 lg:col-span-2 flex items-center gap-2">
            <input
              id="cp-anexo-input"
              type="file"
              className="hidden"
              accept="application/pdf,image/*,.xml"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadAnexo(f); e.currentTarget.value = ""; }}
            />
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => document.getElementById("cp-anexo-input")?.click()}>
              <Paperclip className="h-4 w-4 mr-1" />{uploading ? "Enviando..." : (form.anexo_url ? "Trocar anexo" : "Anexar boleto/NF")}
            </Button>
            {form.anexo_url && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                <a href={form.anexo_url} target="_blank" rel="noreferrer" className="text-primary hover:underline truncate max-w-[200px]" title={form.anexo_nome}>
                  {form.anexo_nome || "anexo"}
                </a>
                <button type="button" onClick={() => setForm({ ...form, anexo_url: "", anexo_nome: "" })} className="text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
          <div className="md:col-span-3 lg:col-span-4 flex gap-2">
            <Button onClick={handleSave}><Plus className="h-4 w-4 mr-1" />{editingId ? "Salvar" : "Adicionar"}</Button>
            {editingId && <Button variant="outline" onClick={() => { setEditingId(null); setForm(empty); }}>Cancelar</Button>}
          </div>
        </CardContent>
      </Card>
      )}

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              {filtradas.length} conta(s) — Total: {formatBRL(totais.total)} | Pago: {formatBRL(totais.pago)}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Input placeholder="Buscar descrição/fornecedor..." value={busca} onChange={(e) => { setBusca(e.target.value); setPage(1); }} className="w-64" />
              {hasFiltros && (
                <Button variant="ghost" size="sm" onClick={limparFiltros} className="h-9 gap-1 text-xs text-muted-foreground">
                  <X className="h-3.5 w-3.5" /> Limpar filtros
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2 pt-3 border-t">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mr-1 pb-2">
              <Filter className="h-3.5 w-3.5" /> Filtros:
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Vencimento de</label>
              <Input type="date" value={fDataIni} onChange={(e) => { setFDataIni(e.target.value); setPage(1); }} className="h-9 w-40 text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">até</label>
              <Input type="date" value={fDataFim} onChange={(e) => { setFDataFim(e.target.value); setPage(1); }} className="h-9 w-40 text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Status</label>
              <Select value={filtroStatus} onValueChange={(v) => { setFiltroStatus(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-36 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="aberta">Em aberto</SelectItem>
                  <SelectItem value="vencida">Vencidas</SelectItem>
                  <SelectItem value="parcial">Parcial</SelectItem>
                  <SelectItem value="paga">Pagas</SelectItem>
                  <SelectItem value="cancelada">Canceladas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Fornecedor</label>
              <SearchableFilter className="w-52" value={fFornecedor} placeholder="Nome, fantasia ou CNPJ..."
                onChange={(v) => { setFFornecedor(v); setPage(1); }}
                options={[
                  ...fornecedores.map((f: any) => ({ value: f.id, label: f.nome, extra: `${f.nome_fantasia ?? ""} ${f.cnpj ?? ""} ${f.codigo ?? ""}` })),
                  ...Array.from(new Set(contasPagar.filter(c => !c.fornecedor_id && c.fornecedor_nome).map(c => c.fornecedor_nome as string)))
                    .filter(n => !fornecedores.some((f: any) => f.nome === n))
                    .map(n => ({ value: `nome:${n}`, label: n })),
                ].sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true }))} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Categoria DRE</label>
              <SearchableFilter className="w-48" allLabel="Todas" value={fPlanoConta}
                onChange={(v) => { setFPlanoConta(v); setPage(1); }}
                options={planoContas.filter(p => p.tipo === "despesa").map((p: any) => ({ value: p.id, label: p.nome, extra: p.codigo ?? "" }))} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Centro de custo</label>
              <SearchableFilter className="w-48" value={fCentroCusto}
                onChange={(v) => { setFCentroCusto(v); setPage(1); }}
                options={opcoesCentroCusto} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Conta bancária</label>
              <SearchableFilter className="w-48" allLabel="Todas" value={fContaBanc}
                onChange={(v) => { setFContaBanc(v); setPage(1); }}
                options={contasBancarias.map((c: any) => ({ value: c.id, label: c.nome, extra: `${c.banco ?? ""} ${c.agencia ?? ""} ${c.conta ?? ""}` }))} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Valor mín</label>
              <Input value={fValorMin} onChange={(e) => { setFValorMin(e.target.value); setPage(1); }} placeholder="0,00" className="h-9 w-28 text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Valor máx</label>
              <Input value={fValorMax} onChange={(e) => { setFValorMax(e.target.value); setPage(1); }} placeholder="0,00" className="h-9 w-28 text-xs" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {periodo.mesAtual && (
            <p className="mb-3 text-xs text-muted-foreground" data-testid="aviso-mes-atual">
              Mostrando os lançamentos com vencimento em {formatDate(periodo.inicio)} a {formatDate(periodo.fim)} (mês atual). Para ver outros períodos, use o filtro de vencimento.
            </p>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vencimento</TableHead><TableHead>Descrição</TableHead><TableHead className="text-center">OC</TableHead><TableHead>Centro de custo</TableHead><TableHead>Fornecedor</TableHead>
                <TableHead className="text-right">Valor</TableHead><TableHead className="text-right">Pago</TableHead>
                <TableHead>Status</TableHead><TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((c) => (
                <TableRow key={c.id} className={isVencida(c) ? "bg-red-50/50" : ""}>
                  <TableCell className="tabular-nums">{formatDate(c.data_vencimento)}</TableCell>
                  <TableCell className="font-medium">
                    {c.descricao}
                    {(() => {
                      const itens = rateiosPagar.filter(r => r.conta_pagar_id === c.id);
                      if (itens.length === 0) return null;
                      const detalhe = itens.map(r => `${centrosCusto.find(cc => cc.id === r.centro_custo_id)?.nome || "?"}: ${Number(r.percentual).toFixed(2)}% (${formatBRL(Number(r.valor))})`).join("\n");
                      return <Badge variant="secondary" className="ml-2" title={detalhe}>Rateio ({itens.length})</Badge>;
                    })()}
                  </TableCell>
                  <TableCell className="text-center">
                    {(() => {
                      const pcId = (c as any).pedido_compra_id as string | null | undefined;
                      if (!pcId) return <span className="text-muted-foreground">—</span>;
                      const oc = pedidosCompra.find(p => p.id === pcId);
                      if (!oc) return <span className="text-muted-foreground">—</span>;
                      return (
                        <button
                          type="button"
                          onClick={() => navigate(`/compras/recebimento?ocId=${pcId}`)}
                          className="font-mono text-sm text-primary underline underline-offset-2 hover:opacity-80"
                          title={`Abrir a OC-${String(oc.numero).padStart(4, "0")} na tela de Recebimento de Materiais`}
                        >
                          OC-{String(oc.numero).padStart(4, "0")}
                        </button>
                      );
                    })()}
                  </TableCell>
                  <TableCell data-testid="centro-custo-titulo">
                    {(() => {
                      const nomes = centrosPorTitulo.get(c.id) ?? [];
                      if (nomes.length === 0) return <span className="text-muted-foreground">—</span>;
                      return (
                        <div className="max-w-[16rem] text-sm leading-snug" title={nomes.join("\n")}>
                          {nomes.map(nome => <div key={nome} className="truncate">{nome}</div>)}
                        </div>
                      );
                    })()}
                  </TableCell>
                  <TableCell>{c.fornecedor_nome || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatBRL(Number(c.valor_total))}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatBRL(Number(c.valor_pago))}</TableCell>
                  <TableCell>{statusBadge(c)}{(c as any).bloqueado_pagamento && <Badge variant="destructive" className="ml-1" title={(c as any).motivo_bloqueio || ""}>NÃO PAGAR</Badge>}</TableCell>
                  <TableCell className="text-right">
                    {podeBaixar && c.status !== "paga" && c.status !== "cancelada" && (
                      <Button size="sm" variant="ghost" onClick={() => { if ((c as any).bloqueado_pagamento) { toast.error(`Pagamento bloqueado: ${(c as any).motivo_bloqueio || "recebimento rejeitado"}`); return; } setBaixaConta(c); }} title="Baixar"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /></Button>
                    )}
                    {podeBaixar && (c.status === "paga" || c.status === "parcial") && (
                      <Button size="sm" variant="ghost" onClick={() => setEstornoConta({ conta: c, acao: "estornar" })} title="Estornar pagamento"><Undo2 className="h-3.5 w-3.5 text-amber-600" /></Button>
                    )}
                    {podeLiberarBloqueio && (c as any).bloqueado_pagamento && c.status !== "paga" && c.status !== "cancelada" && (
                      <Button size="sm" variant="ghost" onClick={() => { setLiberaConta(c); setLiberaMotivo(""); }} title="Liberar pagamento bloqueado"><LockOpen className="h-3.5 w-3.5 text-blue-600" /></Button>
                    )}
                    {podeEditar && c.status !== "paga" && c.status !== "cancelada" && (
                      <Button size="sm" variant="ghost" onClick={() => setEstornoConta({ conta: c, acao: "cancelar" })} title="Cancelar com motivo"><Ban className="h-3.5 w-3.5 text-orange-600" /></Button>
                    )}
                    {podeProrrogarTitulo(c.status, podeEditar) && <Button size="sm" variant="ghost" onClick={() => setProrrogarConta(c)} title="Prorrogar vencimento" aria-label={`Prorrogar vencimento de ${c.descricao}`}><CalendarClock className="h-3.5 w-3.5" /></Button>}
                    {podeEditar && <Button size="sm" variant="ghost" onClick={() => setSupervPending(c)} title="Editar (requer supervisão)"><Pencil className="h-3.5 w-3.5" /></Button>}
                    {podeExcluir && <Button size="sm" variant="ghost" onClick={() => requestDelete(c.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
              {paginated.length === 0 && <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-6">Nenhuma conta.</TableCell></TableRow>}
            </TableBody>
          </Table>
          <PaginationControls currentPage={page} totalItems={filtradas.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
        </CardContent>
      </Card>

      <BaixaDialog open={!!baixaConta} onOpenChange={(o) => !o && setBaixaConta(null)} conta={baixaConta} modo="pagar" />
      <ProrrogarTituloDialog conta={prorrogarConta} podeEditar={podeEditar} onClose={() => setProrrogarConta(null)} />

      <Dialog open={!!liberaConta} onOpenChange={(o) => { if (!o) { setLiberaConta(null); setLiberaMotivo(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Liberar pagamento bloqueado</DialogTitle></DialogHeader>
          {liberaConta && (
            <div className="space-y-3 text-sm">
              <div className="rounded-md border bg-muted/40 p-3 space-y-1">
                <p><span className="font-semibold">Conta:</span> {liberaConta.descricao}</p>
                <p><span className="font-semibold">Fornecedor:</span> {liberaConta.fornecedor_nome || "—"}</p>
                <p><span className="font-semibold">Valor:</span> {formatBRL(Number(liberaConta.valor_total))}</p>
                <p className="text-destructive"><span className="font-semibold text-foreground">Motivo do bloqueio:</span> {(liberaConta as any).motivo_bloqueio || "Recebimento rejeitado"}</p>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Motivo da liberação *</label>
                <Textarea value={liberaMotivo} onChange={(e) => setLiberaMotivo(e.target.value)} rows={3} maxLength={500} placeholder="Ex.: fornecedor repos o material rejeitado e a nota foi regularizada" />
                <p className="text-[11px] text-muted-foreground text-right">{liberaMotivo.length}/500</p>
              </div>
              <p className="text-xs text-muted-foreground">Ao liberar, a marca "NÃO PAGAR" é removida e a conta volta a poder ser baixada normalmente. A liberação fica registrada no histórico da conta.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setLiberaConta(null); setLiberaMotivo(""); }}>Cancelar</Button>
            <Button onClick={liberarPagamento} disabled={liberando}>{liberando ? "Liberando..." : "Liberar pagamento"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <EstornoCancelamentoDialog
        open={!!estornoConta}
        onOpenChange={(o) => !o && setEstornoConta(null)}
        conta={estornoConta?.conta || null}
        modo="pagar"
        acao={estornoConta?.acao || "estornar"}
      />
      <SupervisorPasswordDialog
        open={!!supervPending}
        onOpenChange={(o) => !o && setSupervPending(null)}
        descricao="A edição de lançamentos financeiros exige aprovação de um supervisor. A justificativa será registrada na observação da conta."
        onAuthorized={async ({ email, justificativa }) => {
          const c = supervPending!;
          const carimbo = `[AJUSTE AUTORIZADO ${new Date().toLocaleString("pt-BR")} por ${email}] ${justificativa}`;
          const novaObs = c.observacao ? `${c.observacao}\n${carimbo}` : carimbo;
          setEditingId(c.id);
          const existentes = rateiosPagar.filter(r => r.conta_pagar_id === c.id);
          if (existentes.length > 0) {
            setUsarRateio(true);
            setRateio(existentes.map(r => ({ centro_custo_id: r.centro_custo_id, percentual: String(r.percentual) })));
          } else {
            setUsarRateio(false); setRateio([]);
          }
          setForm({
            ...c,
            observacao: novaObs,
            valor_total: c.valor_total,
            data_emissao: c.data_emissao || "",
            data_vencimento: c.data_vencimento,
          });
          toast.success("Edição autorizada.");
        }}
      />
      <DoubleConfirmDelete open={!!deleteId} onOpenChange={(o) => !o && cancelDelete()} onConfirm={async () => { if (!podeExcluir) { toast.error("Você não possui permissão para esta ação."); cancelDelete(); return; } if (deleteId) { await deleteContaPagar(deleteId); cancelDelete(); } }} />
    </div>
  );
}
