import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, MessageCircle, Search, ShieldCheck, Smartphone, Trophy } from "lucide-react";
import { useCotacaoCompras } from "@/contexts/CotacaoComprasContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { useAprovarCotacoesMenorPreco, type PreviaCotacao } from "@/hooks/useAprovarCotacoesMenorPreco";
import { previaMenorPreco } from "@/lib/aprovacaoMenorPreco";
import { opcoesCentroCustoCompras } from "@/lib/centroCustoCompras";
import { subtotalItensProposta } from "@/lib/itensPropostaCotacao";
import { matchNumero } from "@/lib/matchNumero";
import FiltroCentroCustoDestacado from "@/components/compras/FiltroCentroCustoDestacado";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast } from "sonner";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const dataBr = (d: string) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");
const POR_PAGINA = 7;

export default function AprovacaoSmart() {
  const { cotacoes } = useCotacaoCompras();
  const { requisicoes } = useRequisicaoCompras();
  const aprovacao = useAprovarCotacoesMenorPreco({
    justificativa: "Aprovação SMART — menor preço por item",
    origem: "Aprovação SMART — menor preço",
    permissaoExtra: "aprovacao_smart.aprovar",
  });
  const { processing, otpStep, otpCode, setOtpCode, otpTelefone, otpError, enviarOtp, podeAprovarCot } = aprovacao;

  const [centroCusto, setCentroCusto] = useState("Todos");
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [alvoId, setAlvoId] = useState("");
  const [confirmando, setConfirmando] = useState(false);

  const previas = useMemo(() => cotacoes
    .filter(c => c.status === "Aguardando Aprovação" && c.propostas.length > 0)
    .sort((a, b) => b.numero - a.numero)
    .map(c => previaMenorPreco(c, requisicoes.find(r => r.id === c.requisicaoId))), [cotacoes, requisicoes]);

  const centros = useMemo(() => opcoesCentroCustoCompras(previas.map(p => p.cotacao), requisicoes), [previas, requisicoes]);

  const lista = useMemo(() => {
    const termo = normal(busca.trim());
    return previas.filter(p => {
      if (centroCusto !== "Todos" && (p.centroCusto || p.centroCustoNome) !== centroCusto) return false;
      if (!termo) return true;
      return matchNumero(p.cotacao.numero, termo) || matchNumero(p.reqNumero, termo)
        || normal([p.cotacao.comprador, p.centroCustoNome, ...p.porFornecedor.map(f => f.fornecedorNome), ...p.itens.map(i => i.descricao)].join(" ")).includes(termo);
    });
  }, [previas, centroCusto, busca]);

  const alvo: PreviaCotacao | null = previas.find(p => p.cotacao.id === alvoId) ?? null;
  const reqAlvo = alvo ? requisicoes.find(r => r.id === alvo.cotacao.requisicaoId) : undefined;
  const ocupado = processing || otpStep === "verifying";

  const fechar = () => { if (ocupado) return; setAlvoId(""); setConfirmando(false); };
  const abrir = (p: PreviaCotacao) => { setAlvoId(p.cotacao.id); setConfirmando(false); };

  const pedirCodigo = () => {
    if (!alvo || !alvo.possivel) return;
    if (aprovacao.iniciar([alvo])) setConfirmando(true);
  };

  const confirmar = async () => {
    if (!alvo) return;
    const numero = alvo.cotacao.numero;
    const resultado = await aprovacao.executar([alvo]);
    if (resultado.status === "codigo") return;
    setConfirmando(false);
    if (resultado.status !== "feito") return;
    if (resultado.aprovadas === 0) {
      toast.error(`Não foi possível aprovar a cotação #${numero}. Confira a cotação e tente novamente.`);
      return;
    }
    setAlvoId("");
    toast.success(`Cotação #${numero} aprovada: ${resultado.pedidos} ordem(ns) de compra emitida(s) e assinada(s).`);
  };

  return <div className="mx-auto max-w-3xl space-y-4 p-3 sm:p-5">
    <header className="flex items-center gap-2">
      <Smartphone className="h-6 w-6 shrink-0 text-primary" />
      <div className="min-w-0">
        <h1 className="text-xl font-bold">Aprovação SMART</h1>
        <p className="text-xs text-muted-foreground">Cotações aguardando aprovação, pelo menor preço de cada item</p>
      </div>
    </header>

    <FiltroCentroCustoDestacado value={centroCusto} onValueChange={v => { setCentroCusto(v); setPagina(1); }} options={centros} />

    <div className="relative">
      <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
      <Input className="h-11 pl-9" aria-label="Buscar cotação" placeholder="Nº da cotação ou RCS, comprador, fornecedor, item..." value={busca} onChange={e => { setBusca(e.target.value); setPagina(1); }} />
    </div>

    <p className="text-sm text-muted-foreground" data-testid="aprovacao-smart-total">
      {lista.length} cotação(ões) aguardando aprovação · {brl(lista.reduce((s, p) => s + p.totalCotacao, 0))}
    </p>

    {!podeAprovarCot && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
      Seu perfil abre esta tela, mas não tem a permissão “Pode Finalizar Cotação”. Você pode consultar, mas não aprovar.
    </p>}

    {lista.length === 0
      ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhuma cotação aguardando aprovação.</p>
      : <ul className="space-y-3">{paginate(lista, pagina, POR_PAGINA).paginated.map(p => <li key={p.cotacao.id}>
        <button type="button" onClick={() => abrir(p)} className="w-full rounded-xl border bg-card p-4 text-left shadow-sm active:scale-[0.99]">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <span className="text-lg font-bold text-primary">Cotação #{p.cotacao.numero} <span className="text-sm font-medium text-muted-foreground">· RCS #{p.reqNumero}</span></span>
            <span className="text-lg font-bold">{brl(p.totalCotacao)}</span>
          </div>
          <p className="mt-1 truncate font-medium">{p.centroCustoNome || "Sem centro de custo"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {p.itens.length} item(ns) · {p.cotacao.propostas.length} proposta(s){p.cotacao.comprador ? ` · ${p.cotacao.comprador}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {p.possivel
              ? p.porFornecedor.map(f => <Badge key={f.fornecedorId} variant="secondary" className="text-xs">{f.fornecedorNome} · {brl(f.total)}</Badge>)
              : <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" />{p.motivo}</Badge>}
          </div>
        </button>
      </li>)}</ul>}

    {lista.length > POR_PAGINA && <PaginationControls currentPage={pagina} totalItems={lista.length} onPageChange={setPagina} pageSize={POR_PAGINA} />}

    <Sheet open={!!alvo} onOpenChange={v => !v && fechar()}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-2xl">
        {alvo && <div className="mx-auto max-w-3xl space-y-4 pb-4">
          <SheetHeader>
            <SheetTitle className="text-left">Cotação #{alvo.cotacao.numero} · RCS #{alvo.reqNumero}</SheetTitle>
            <SheetDescription className="text-left">{alvo.centroCustoNome || "Sem centro de custo"}</SheetDescription>
          </SheetHeader>

          <div className="space-y-1 text-sm">
            {reqAlvo?.solicitante && <p>Solicitante: <b>{reqAlvo.solicitante}</b>{reqAlvo.dataCriacao ? ` · ${dataBr(reqAlvo.dataCriacao)}` : ""}</p>}
            {reqAlvo?.urgencia && <p>Urgência: <b>{reqAlvo.urgencia}</b></p>}
            {alvo.cotacao.comprador && <p>Comprador: <b>{alvo.cotacao.comprador}</b></p>}
            {reqAlvo?.justificativa && <p className="whitespace-pre-wrap rounded-lg bg-muted p-3"><span className="font-semibold">Descrição do pedido: </span>{reqAlvo.justificativa}</p>}
          </div>

          <section>
            <p className="mb-2 flex items-center gap-1 text-sm font-semibold"><Trophy className="h-4 w-4 text-primary" /> Menor preço por item</p>
            <ul className="divide-y rounded-lg border">
              {alvo.itens.map(i => <li key={i.itemId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{i.descricao}</p>
                  <p className="text-xs text-muted-foreground">{i.fornecedorId ? `${i.fornecedorNome} · ${i.quantidade} × ${brl(i.precoUnitario)}` : "Nenhum fornecedor ofertou este item"}</p>
                </div>
                <span className="font-semibold">{i.fornecedorId ? brl(i.total) : "—"}</span>
              </li>)}
            </ul>
          </section>

          <section>
            <p className="mb-2 text-sm font-semibold">Propostas recebidas</p>
            <ul className="divide-y rounded-lg border">
              {alvo.cotacao.propostas.map(pr => <li key={pr.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{pr.fornecedorNome}</p>
                  <p className="text-xs text-muted-foreground">{[pr.condicaoPagamento, pr.prazoEntrega && `Prazo: ${pr.prazoEntrega}`].filter(Boolean).join(" · ") || "Sem condições informadas"}</p>
                </div>
                <span className="font-semibold">{brl(subtotalItensProposta(pr.itens))}</span>
              </li>)}
            </ul>
          </section>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-primary/5 p-3">
            <span className="text-sm font-semibold">Total a aprovar (menor preço)</span>
            <span className="text-xl font-bold text-primary">{brl(alvo.totalCotacao)}</span>
          </div>

          {alvo.possivel && alvo.semOferta > 0 && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            {alvo.semOferta} item(ns) sem oferta de nenhum fornecedor ficam fora desta aprovação e da Ordem de Compra.
          </p>}

          {!alvo.possivel && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            {alvo.motivo}. Use a tela Cotações para aprovar por item ou completar as propostas.
          </p>}

          {confirmando && <section className="space-y-2 rounded-lg border p-3">
            <p className="flex items-center gap-2 text-sm font-medium"><MessageCircle className="h-4 w-4 text-primary" /> Confirmação por código no WhatsApp</p>
            {otpStep === "sending" && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Enviando código para seu WhatsApp…</p>}
            {(otpStep === "await" || otpStep === "verifying") && <>
              <p className="text-xs text-muted-foreground">Enviamos um código de 6 dígitos para o WhatsApp <b>{otpTelefone || "cadastrado"}</b>.</p>
              <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} disabled={ocupado}>
                <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map(i => <InputOTPSlot key={i} index={i} className="h-12 w-11 text-lg" />)}</InputOTPGroup>
              </InputOTP>
            </>}
            {otpError && <p role="alert" className="text-xs text-destructive">{otpError}</p>}
            {(otpStep === "idle" || otpStep === "await") && <Button variant="ghost" size="sm" onClick={() => void enviarOtp()} disabled={ocupado}>
              {otpStep === "idle" ? "Enviar código de confirmação" : "Reenviar código"}
            </Button>}
          </section>}

          {confirmando
            ? <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-14" disabled={ocupado} onClick={() => setConfirmando(false)}>Voltar</Button>
              <Button className="h-14 text-base" disabled={ocupado || otpStep !== "await" || otpCode.length !== 6} onClick={() => void confirmar()}>
                {ocupado ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <ShieldCheck className="mr-2 h-5 w-5" />}
                {processing ? "Aprovando..." : otpStep === "verifying" ? "Validando..." : "Confirmar"}
              </Button>
            </div>
            : <Button className="h-14 w-full text-base" disabled={!alvo.possivel || !podeAprovarCot} onClick={pedirCodigo}>
              <CheckCircle2 className="mr-2 h-5 w-5" /> Aprovar pelo menor preço
            </Button>}
        </div>}
      </SheetContent>
    </Sheet>
  </div>;
}
