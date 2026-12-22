import { useMemo, useState } from "react";
import { loadPersistedFilters, usePersistFilters } from "@/lib/persistedFilters";
import { useCotacaoCompras } from "@/contexts/CotacaoComprasContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { useAprovarCotacoesMenorPreco, type PreviaCotacao } from "@/hooks/useAprovarCotacoesMenorPreco";
import { previaMenorPreco } from "@/lib/aprovacaoMenorPreco";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { matchNumero } from "@/lib/matchNumero";
import { CheckCircle2, Search, Trophy, AlertTriangle, ShieldCheck, MessageCircle, Loader2 } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

type Preview = PreviaCotacao;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function AprovarLoteCotacoesPage() {
  const { cotacoes } = useCotacaoCompras();
  const { requisicoes } = useRequisicaoCompras();
  const { toast } = useToast();
  const aprovacao = useAprovarCotacoesMenorPreco({
    justificativa: "Aprovação em lote — menor preço por item",
    origem: "aprovação em lote — menor preço",
  });
  const { processing, otpStep, otpCode, setOtpCode, otpTelefone, otpError, enviarOtp } = aprovacao;


  const _alcSavedFilters = loadPersistedFilters<{ search: string; fCompradorId: string; fFornecedorId: string; fCentroCustoId: string; fStatus: string; fValorMin: string; fValorMax: string; }>("aprovar_lote_cotacoes_filters_v1");
  const [search, setSearch] = useState(_alcSavedFilters?.search ?? "");
  const [fCompradorId, setFCompradorId] = useState<string>(_alcSavedFilters?.fCompradorId ?? "__all__");
  const [fFornecedorId, setFFornecedorId] = useState<string>(_alcSavedFilters?.fFornecedorId ?? "__all__");
  const [fCentroCustoId, setFCentroCustoId] = useState<string>(_alcSavedFilters?.fCentroCustoId ?? "__all__");
  const [fStatus, setFStatus] = useState<string>(_alcSavedFilters?.fStatus ?? "__all__");
  const [fValorMin, setFValorMin] = useState<string>(_alcSavedFilters?.fValorMin ?? "");
  const [fValorMax, setFValorMax] = useState<string>(_alcSavedFilters?.fValorMax ?? "");
  usePersistFilters("aprovar_lote_cotacoes_filters_v1", { search, fCompradorId, fFornecedorId, fCentroCustoId, fStatus, fValorMin, fValorMax });
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const elegiveis = useMemo(() => {
    return cotacoes
      .filter(c => (c.status === "Em Andamento" || c.status === "Aguardando Aprovação") && c.propostas.length > 0)
      .sort((a, b) => b.numero - a.numero);
  }, [cotacoes]);

  const previews: Preview[] = useMemo(
    () => elegiveis.map(c => previaMenorPreco(c, requisicoes.find(r => r.id === c.requisicaoId))),
    [elegiveis, requisicoes],
  );

  const compradoresOpts = useMemo(() => {
    const set = new Set<string>();
    previews.forEach(p => { if (p.cotacao.comprador) set.add(p.cotacao.comprador); });
    return Array.from(set).sort();
  }, [previews]);

  const fornecedoresOpts = useMemo(() => {
    const map = new Map<string, string>();
    previews.forEach(p => p.porFornecedor.forEach(f => map.set(f.fornecedorId, f.fornecedorNome)));
    return Array.from(map.entries()).map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [previews]);

  const centrosCustoOpts = useMemo(() => {
    const map = new Map<string, string>();
    previews.forEach(p => { if (p.centroCusto) map.set(p.centroCusto, p.centroCustoNome); });
    return Array.from(map.entries()).map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [previews]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    const vMin = parseFloat(fValorMin.replace(",", ".")) || null;
    const vMax = parseFloat(fValorMax.replace(",", ".")) || null;
    return previews.filter(p => {
      if (s && !(
        matchNumero(p.cotacao.numero, s) ||
        matchNumero(p.reqNumero, s) ||
        p.cotacao.comprador.toLowerCase().includes(s) ||
        p.centroCustoNome.toLowerCase().includes(s) ||
        p.porFornecedor.some(f => f.fornecedorNome.toLowerCase().includes(s))
      )) return false;
      if (fCompradorId !== "__all__" && p.cotacao.comprador !== fCompradorId) return false;
      if (fFornecedorId !== "__all__" && !p.porFornecedor.some(f => f.fornecedorId === fFornecedorId)) return false;
      if (fCentroCustoId !== "__all__" && p.centroCusto !== fCentroCustoId) return false;
      if (fStatus === "pronta" && !p.possivel) return false;
      if (fStatus === "incompleta" && p.possivel) return false;
      if (vMin !== null && p.totalCotacao < vMin) return false;
      if (vMax !== null && p.totalCotacao > vMax) return false;
      return true;
    });
  }, [previews, search, fCompradorId, fFornecedorId, fCentroCustoId, fStatus, fValorMin, fValorMax]);

  const { paginated, totalPages } = paginate(filtered, page, pageSize);

  const toggle = (id: string) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const selecionaveis = paginated.filter(p => p.possivel).map(p => p.cotacao.id);
  const allSelected = selecionaveis.length > 0 && selecionaveis.every(id => selected.includes(id));
  const toggleAll = () => setSelected(allSelected ? selected.filter(id => !selecionaveis.includes(id)) : [...new Set([...selected, ...selecionaveis])]);

  const selecionados = filtered.filter(p => selected.includes(p.cotacao.id) && p.possivel);
  const totalSelecionado = selecionados.reduce((s, p) => s + p.totalCotacao, 0);

  const abrirConfirmacao = () => {
    if (selecionados.length === 0) return;
    if (aprovacao.iniciar(selecionados)) setConfirmOpen(true);
  };

  const executar = async () => {
    const resultado = await aprovacao.executar(selecionados);
    if (resultado.status === "codigo") return;
    setConfirmOpen(false);
    if (resultado.status !== "feito") return;
    setSelected([]);
    toast({ title: `Lote processado: ${resultado.aprovadas} cotação(ões) aprovada(s), ${resultado.pedidos} PC(s) emitido(s) e assinado(s).` });
  };

  return (
    <div className="space-y-4 pt-[15px] pl-0 pr-[10px]">
      <div className="flex flex-wrap items-center justify-between gap-2 mx-[7px]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" /> Aprovação em Lote — Menor Preço
          </h1>
          <p className="text-sm text-muted-foreground">Aprova automaticamente, para cada item de cada cotação selecionada, o fornecedor com o menor preço unitário e emite os Ordens de Compra agrupados por fornecedor.</p>
        </div>
        <Button
          disabled={selecionados.length === 0 || processing}
          onClick={abrirConfirmacao}
          className="gap-2"
        >
          <CheckCircle2 className="h-4 w-4" />
          Aprovar Lote ({selecionados.length})
        </Button>
      </div>

      <Card className="mx-[7px]">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><Search className="h-4 w-4" /> Filtros</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setFCompradorId("__all__"); setFFornecedorId("__all__"); setFCentroCustoId("__all__"); setFStatus("__all__"); setFValorMin(""); setFValorMax(""); setPage(1); }}>Limpar</Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-3">
            <Input className="lg:col-span-2" placeholder="Buscar nº cotação, RCS, comprador, fornecedor, centro de custo..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            <Select value={fCompradorId} onValueChange={(v) => { setFCompradorId(v); setPage(1); }}>
              <SelectTrigger><SelectValue placeholder="Comprador" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos compradores</SelectItem>
                {compradoresOpts.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={fFornecedorId} onValueChange={(v) => { setFFornecedorId(v); setPage(1); }}>
              <SelectTrigger><SelectValue placeholder="Fornecedor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos fornecedores</SelectItem>
                {fornecedoresOpts.map(f => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={fCentroCustoId} onValueChange={(v) => { setFCentroCustoId(v); setPage(1); }}>
              <SelectTrigger><SelectValue placeholder="Centro de Custo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos centros de custo</SelectItem>
                {centrosCustoOpts.map(cc => <SelectItem key={cc.id} value={cc.id}>{cc.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={fStatus} onValueChange={(v) => { setFStatus(v); setPage(1); }}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos status</SelectItem>
                <SelectItem value="pronta">Pronta</SelectItem>
                <SelectItem value="incompleta">Incompleta</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Input type="number" inputMode="decimal" placeholder="Valor mín." value={fValorMin} onChange={e => { setFValorMin(e.target.value); setPage(1); }} />
              <Input type="number" inputMode="decimal" placeholder="Valor máx." value={fValorMax} onChange={e => { setFValorMax(e.target.value); setPage(1); }} />
            </div>
          </div>
          <div className="text-sm text-muted-foreground">
            {filtered.length} cotação(ões) elegível(is) — {selecionados.length} selecionada(s) — Total: <span className="font-semibold ml-1">{brl(totalSelecionado)}</span>
          </div>
        </CardContent>
      </Card>

      <div className="border rounded-lg mx-[7px] overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} disabled={selecionaveis.length === 0} />
              </TableHead>
              <TableHead className="text-center">Nº Cotação</TableHead>
              <TableHead className="text-center">RCS</TableHead>
              <TableHead>Centro de Custo</TableHead>
              <TableHead>Comprador</TableHead>
              <TableHead className="text-center">Itens</TableHead>
              <TableHead>Fornecedores Vencedores (menor preço)</TableHead>
              <TableHead className="text-right">Total (menor preço)</TableHead>
              <TableHead className="text-center">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">Nenhuma cotação elegível.</TableCell></TableRow>
            ) : paginated.map(p => (
              <TableRow key={p.cotacao.id} className={!p.possivel ? "opacity-60" : ""}>
                <TableCell>
                  <Checkbox checked={selected.includes(p.cotacao.id)} disabled={!p.possivel} onCheckedChange={() => toggle(p.cotacao.id)} />
                </TableCell>
                <TableCell className="text-center font-medium">#{p.cotacao.numero}</TableCell>
                <TableCell className="text-center">#{p.reqNumero}</TableCell>
                <TableCell>
                  {p.centroCustoNome ? (
                    <Badge variant="outline" className="text-xs whitespace-nowrap">{p.centroCustoNome}</Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>{p.cotacao.comprador}</TableCell>
                <TableCell className="text-center">{p.itens.length}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {p.porFornecedor.map(f => (
                      <Badge key={f.fornecedorId} variant="secondary" className="text-xs">
                        {f.fornecedorNome} · {f.qtdItens} it. · {brl(f.total)}
                      </Badge>
                    ))}
                    {p.porFornecedor.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                  </div>
                </TableCell>
                <TableCell className="text-right font-semibold">{brl(p.totalCotacao)}</TableCell>
                <TableCell className="text-center">
                  {p.possivel ? (
                    <Badge className="bg-green-100 text-green-800 border-green-300">{p.semOferta > 0 ? `Pronta · ${p.semOferta} sem oferta` : "Pronta"}</Badge>
                  ) : (
                    <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> {p.motivo}</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <PaginationControls currentPage={page} totalItems={filtered.length} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />

      <Dialog open={confirmOpen} onOpenChange={(o) => !processing && setConfirmOpen(o)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> Confirmar Aprovação em Lote</DialogTitle>
            <DialogDescription>
              Serão aprovadas <b>{selecionados.length}</b> cotação(ões), gerando ordens de compra agrupados por fornecedor vencedor e assinados eletronicamente em seu nome.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto space-y-3">
            {selecionados.map(p => (
              <div key={p.cotacao.id} className="border rounded p-2 text-sm">
                <div className="font-medium">Cotação #{p.cotacao.numero} · RCS #{p.reqNumero}{p.centroCustoNome ? ` · ${p.centroCustoNome}` : ""} — Total {brl(p.totalCotacao)}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.porFornecedor.map(f => (
                    <Badge key={f.fornecedorId} variant="outline" className="text-xs">{f.fornecedorNome} · {f.qtdItens} it. · {brl(f.total)}</Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="text-right font-semibold border-t pt-2">Valor total do lote: {brl(totalSelecionado)}</div>

          <div className="border-t pt-3 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <MessageCircle className="h-4 w-4 text-green-600" />
              Confirmação em duas etapas (WhatsApp)
            </div>
            {otpStep === "sending" && (
              <div className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Enviando código para seu WhatsApp…</div>
            )}
            {(otpStep === "await" || otpStep === "verifying") && (
              <>
                <p className="text-xs text-muted-foreground">
                  Enviamos um código de 6 dígitos para o WhatsApp <b>{otpTelefone || "cadastrado"}</b>. Digite abaixo para confirmar.
                </p>
                <div className="flex items-center gap-3">
                  <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} disabled={otpStep === "verifying" || processing}>
                    <InputOTPGroup>
                      {[0,1,2,3,4,5].map(i => <InputOTPSlot key={i} index={i} />)}
                    </InputOTPGroup>
                  </InputOTP>
                  <Button variant="ghost" size="sm" onClick={enviarOtp} disabled={otpStep === "verifying" || processing}>
                    Reenviar código
                  </Button>
                </div>
              </>
            )}
            {otpStep === "idle" && (
              <Button variant="outline" size="sm" onClick={enviarOtp}>Enviar código de confirmação</Button>
            )}
            {otpError && <div className="text-xs text-destructive">{otpError}</div>}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={processing || otpStep === "verifying"}>Cancelar</Button>
            <Button
              onClick={executar}
              disabled={processing || otpStep !== "await" || otpCode.length !== 6}
              className="gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {processing ? "Processando..." : otpStep === "verifying" ? "Validando código…" : "Confirmar Aprovação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
