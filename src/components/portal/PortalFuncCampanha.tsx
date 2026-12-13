import { Suspense, useState } from "react";
import { Gift, Download, Loader2, RefreshCw } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import PortalLayout from "@/components/portal/PortalLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usePortalAuth } from "@/contexts/PortalAuthContext";
import { portalCall } from "@/lib/portalClient";
import { deliverFile } from "@/lib/downloadArquivo";
import type { CartaoPortalCesta } from "@/lib/cestaPortal";
import { toast } from "sonner";

export default function PortalFuncCampanha() {
  return (
    <PortalLayout requireTipo="funcionario">
      <h1 className="text-xl sm:text-2xl font-semibold mb-4 flex items-center gap-2">
        <Gift className="w-6 h-6" /> Campanha
      </h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando seus cartões...</p>}>
        <MeusCartoes />
      </Suspense>
    </PortalLayout>
  );
}

function MeusCartoes() {
  const { user } = usePortalAuth();
  const { data, refetch, isFetching } = useSuspenseQuery({
    queryKey: ["portal-campanha", user?.cpf],
    queryFn: async () => {
      try { return { ...(await portalCall<{ cartoes: CartaoPortalCesta[] }>("func-campanha-list")), erro: "" }; }
      catch (e) { return { cartoes: [] as CartaoPortalCesta[], erro: e instanceof Error ? e.message : "Não foi possível consultar seus cartões." }; }
    },
    staleTime: 0,
    gcTime: 0,
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Cartões enviados para você pela equipe Lasant.</p>
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className="w-4 h-4 mr-2" />Atualizar</Button>
      </div>
      {data.erro ? <p role="alert" className="text-destructive">{data.erro}</p> : !data.cartoes.length ? (
        <Card><CardContent className="p-6 text-center text-muted-foreground">Nenhum cartão foi enviado para você ainda.</CardContent></Card>
      ) : data.cartoes.map(cartao => <MeuCartao key={cartao.id + cartao.codigo} cartao={cartao} />)}
    </div>
  );
}

function MeuCartao({ cartao }: { cartao: CartaoPortalCesta }) {
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [preparando, setPreparando] = useState(false);
  async function preparar() {
    setPreparando(true);
    try {
      const { criarPdfCartoesCesta } = await import("@/lib/cestaNatal");
      const documento = await criarPdfCartoesCesta([cartao], cartao.campanha, null, true);
      setPdf(documento.output("blob"));
    } catch { toast.error("Não foi possível preparar o cartão PDF. Tente novamente."); }
    finally { setPreparando(false); }
  }
  function baixar() {
    if (!pdf) return;
    void deliverFile(pdf, `cartao-${cartao.controle}.pdf`).catch(() => toast.error("Não foi possível salvar o cartão."));
  }
  return (
    <Card>
      <CardContent className="p-4 sm:p-6 space-y-4">
        <div><h2 className="font-semibold text-lg">{cartao.campanha}</h2><p className="text-sm text-muted-foreground">Controle {cartao.controle} · {cartao.nome}</p></div>
        <dl className="grid gap-3 sm:grid-cols-2 text-sm">
          <div><dt className="text-muted-foreground">Local de retirada</dt><dd className="font-medium">{cartao.localRetirada}</dd></div>
          <div><dt className="text-muted-foreground">Data e horário de retirada</dt><dd className="font-medium">{cartao.dataRetirada}</dd></div>
          <div><dt className="text-muted-foreground">Situação</dt><dd>{cartao.retiradoEm ? `Retirado em ${new Date(cartao.retiradoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Retirada pendente"}</dd></div>
        </dl>
        <p className="text-sm text-muted-foreground">Apresente o cartão PDF e um documento com foto e CPF. O QR Code é válido somente no dia da retirada.</p>
        {pdf ? <Button onClick={baixar}><Download className="w-4 h-4 mr-2" />Baixar cartão PDF</Button> : <Button onClick={() => void preparar()} disabled={preparando}>{preparando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}Preparar cartão PDF</Button>}
      </CardContent>
    </Card>
  );
}