import { useEffect, useState } from "react";
import PortalLayout from "@/components/portal/PortalLayout";
import { portalCall } from "@/lib/portalClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, FileText, Loader2, PenLine, Wrench } from "lucide-react";
import { toast } from "sonner";
import { exibirData } from "@/lib/exibirData";
import { erroAssinaturaTermo, formatarAssinaturaTermo } from "@/lib/termoFerramentas";
import AssinaturaTermoFerramentaDialog from "@/components/portal/AssinaturaTermoFerramentaDialog";

interface FerramentaTermo {
  codigo: string; descricao: string; marca: string; modelo: string; numeroSerie: string;
  patrimonio: string; estadoConservacao: string; valorAquisicao: number;
}
interface Termo {
  id: string; data_vinculo: string; data_devolucao: string; status: string;
  assinado_em: string | null; assinatura_hash: string | null; assinatura_ip: string | null;
  entrega_assinado_em?: string | null; entrega_nome?: string | null; entrega_cargo?: string | null; entrega_hash?: string | null;
  descricoes: string[]; ferramentas: FerramentaTermo[];
}
interface Resposta {
  empresa: { razaoSocial: string; cnpj: string; logradouro: string; numero: string; bairro: string; cidade: string; uf: string };
  funcionario: { nome: string; cpf: string; cargo: string; setor: string };
  termos: Termo[];
}

export default function PortalFuncFerramentas() {
  const [dados, setDados] = useState<Resposta | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [assinar, setAssinar] = useState<Termo | null>(null);

  useEffect(() => {
    portalCall<Resposta>("func-termos-ferramentas")
      .then(setDados)
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const termos = dados?.termos ?? [];
  const nomes = (t: Termo) => (t.descricoes.length ? t.descricoes : t.ferramentas.map((f) => `${f.codigo} - ${f.descricao}`));

  const baixar = async (t: Termo) => {
    if (!dados) return;
    if (t.ferramentas.length === 0) { toast.error("Não foi possível montar o termo: ferramentas não encontradas."); return; }
    setBusy(t.id);
    try {
      const { downloadPdfTermoResponsabilidade } = await import("@/lib/gerarPdfTermoResponsabilidade");
      await downloadPdfTermoResponsabilidade({
        empresa: dados.empresa,
        funcionario: dados.funcionario,
        ferramentas: t.ferramentas,
        dataVinculo: t.data_vinculo,
        assinatura: t.assinado_em && t.assinatura_hash
          ? { assinadoEm: t.assinado_em, hash: t.assinatura_hash, ...(t.assinatura_ip ? { ip: t.assinatura_ip } : {}) }
          : null,
        assinaturaEntrega: t.entrega_assinado_em && t.entrega_hash
          ? { assinadoEm: t.entrega_assinado_em, nome: t.entrega_nome ?? "", hash: t.entrega_hash, ...(t.entrega_cargo ? { cargo: t.entrega_cargo } : {}) }
          : null,
      });
    } catch {
      toast.error("Não foi possível gerar o termo.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <PortalLayout requireTipo="funcionario">
      <div className="flex items-center gap-3 mb-4">
        <div className="bg-primary/10 p-2.5 rounded-xl">
          <Wrench className="h-6 w-6 text-primary" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold">Ferramentas e Equipamentos</h1>
          <p className="text-sm text-muted-foreground">Termos de responsabilidade das ferramentas sob sua guarda</p>
        </div>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {!loading && termos.length === 0 && (
        <Card><CardContent className="p-4 sm:p-6 text-center text-muted-foreground">Nenhuma ferramenta vinculada a você.</CardContent></Card>
      )}

      <div className="space-y-2">
        {termos.map((t) => {
          const podeAssinar = erroAssinaturaTermo(t) === null;
          return (
            <Card key={t.id}>
              <CardContent className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium flex flex-wrap items-center gap-2">
                    Termo de Responsabilidade
                    {t.assinado_em ? (
                      <Badge variant="secondary" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Assinado</Badge>
                    ) : podeAssinar ? (
                      <Badge variant="outline" className="gap-1 border-amber-500 text-amber-700"><Clock className="w-3 h-3" /> Aguardando sua assinatura</Badge>
                    ) : null}
                    {t.status !== "Ativo" && <Badge variant="outline">{t.status}</Badge>}
                  </div>
                  <ul className="list-disc list-inside text-sm text-muted-foreground mt-1 space-y-0.5">
                    {nomes(t).map((n, i) => <li key={i}>{n}</li>)}
                  </ul>
                  <div className="text-xs text-muted-foreground mt-1">
                    Entrega em {exibirData(t.data_vinculo)}
                    {t.data_devolucao && ` — Devolução em ${exibirData(t.data_devolucao)}`}
                  </div>
                  {t.assinado_em && (
                    <div className="text-xs text-muted-foreground mt-0.5 break-all">
                      Assinado em {formatarAssinaturaTermo(t.assinado_em)}
                      {t.assinatura_hash && ` — SHA-256: ${t.assinatura_hash.slice(0, 16)}...`}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => baixar(t)} disabled={busy === t.id}>
                    {busy === t.id ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileText className="w-4 h-4 mr-1" />}Ver termo
                  </Button>
                  {podeAssinar && (
                    <Button size="sm" onClick={() => setAssinar(t)}>
                      <PenLine className="w-4 h-4 mr-1" />Assinar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AssinaturaTermoFerramentaDialog
        open={!!assinar}
        onOpenChange={(v) => { if (!v) setAssinar(null); }}
        termoId={assinar?.id ?? null}
        ferramentas={assinar ? nomes(assinar) : []}
        onAssinado={(id, r) => setDados((d) => d && ({
          ...d,
          termos: d.termos.map((t) => t.id === id ? { ...t, assinado_em: r.assinado_em, assinatura_hash: r.hash, assinatura_ip: r.ip ?? null } : t),
        }))}
      />
    </PortalLayout>
  );
}
