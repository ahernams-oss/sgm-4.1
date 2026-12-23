import { useEffect, useRef, useState } from "react";
import PortalLayout from "@/components/portal/PortalLayout";
import { portalCall, fileToBase64 } from "@/lib/portalClient";
import { abrirCopiaMemoria, urlDeBase64 } from "@/lib/arquivoPrivado";
import { TIPOS_DOCUMENTO_ADMISSAO } from "@/lib/documentosAdmissao";
import { exibirData } from "@/lib/exibirData";
import {
  TAMANHO_MAXIMO_RECADASTRAMENTO, erroConclusaoRecadastramento,
  type CampanhaRecadastramento, type DocumentoRecadastramento, type StatusEnvioRecadastramento,
} from "@/lib/recadastramentoFuncionarios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { CheckCircle2, Eye, Lock, Trash2, Upload } from "lucide-react";

interface Estado {
  campanha: CampanhaRecadastramento | null;
  envio: { status: StatusEnvioRecadastramento; concluido_em: string | null } | null;
  bloqueio: string | null;
  documentos: DocumentoRecadastramento[];
}

const SELO: Record<DocumentoRecadastramento["status"], { texto: string; classe: string }> = {
  pendente: { texto: "Aguardando conferência", classe: "bg-muted text-muted-foreground" },
  aprovado: { texto: "Aprovado", classe: "bg-primary/10 text-primary" },
  recusado: { texto: "Recusado", classe: "bg-destructive/10 text-destructive" },
};

export default function PortalFuncRecadastramento() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [falha, setFalha] = useState(false);
  const [tipo, setTipo] = useState<string>(TIPOS_DOCUMENTO_ADMISSAO[0]);
  const [tipoOutro, setTipoOutro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [concluindo, setConcluindo] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);

  const carregar = () => {
    setFalha(false);
    return portalCall<Estado>("func-recad-status").then(setEstado).catch(() => setFalha(true));
  };
  useEffect(() => { void carregar(); }, []);

  const liberado = !!estado && !estado.bloqueio;
  const docs = estado?.documentos ?? [];

  const enviar = async () => {
    const arquivo = arquivoRef.current?.files?.[0];
    const tipoFinal = tipo === "Outros" ? tipoOutro.trim() : tipo;
    if (!tipoFinal) { toast.error("Informe o nome do documento."); return; }
    if (!arquivo) { toast.error("Escolha o arquivo do documento."); return; }
    if (arquivo.size > TAMANHO_MAXIMO_RECADASTRAMENTO) { toast.error("O arquivo deve ter no máximo 10 MB."); return; }
    setEnviando(true);
    try {
      await portalCall("func-recad-enviar", {
        tipo_documento: tipoFinal, nome_arquivo: arquivo.name, arquivo_base64: await fileToBase64(arquivo),
      });
      toast.success(`${tipoFinal} enviado.`);
      if (arquivoRef.current) arquivoRef.current.value = "";
      setTipoOutro("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar o documento.");
    } finally {
      setEnviando(false);
      await carregar();
    }
  };

  const ver = async (d: DocumentoRecadastramento) => {
    try {
      const { base64, nome } = await portalCall<{ base64?: string; nome?: string }>("func-recad-arquivo", { id: d.id });
      if (!base64) throw new Error("Arquivo não disponível.");
      if (!abrirCopiaMemoria(urlDeBase64(base64, nome || d.arquivo_nome), nome || d.arquivo_nome)) {
        toast.error("O navegador bloqueou a nova aba. Permita pop-ups para ver o documento.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir o documento.");
    }
  };

  const excluir = async (d: DocumentoRecadastramento) => {
    try {
      await portalCall("func-recad-excluir", { id: d.id });
      toast.success("Documento removido.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível excluir o documento.");
    } finally { await carregar(); }
  };

  const pedirConclusao = () => {
    const erro = erroConclusaoRecadastramento(docs);
    if (erro) { toast.error(erro); return; }
    setConfirmar(true);
  };

  const concluir = async () => {
    setConcluindo(true);
    try {
      await portalCall("func-recad-concluir");
      toast.success("Envio concluído. O RH vai conferir seus documentos.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir o envio.");
    } finally {
      setConcluindo(false);
      setConfirmar(false);
      await carregar();
    }
  };

  return (
    <PortalLayout requireTipo="funcionario">
      <h1 className="text-xl sm:text-2xl font-semibold mb-4">Recadastramento</h1>

      {!estado && !falha && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {falha && (
        <Card><CardContent role="alert" className="p-4 sm:p-6 text-center space-y-3">
          <p className="text-sm text-destructive">Não foi possível carregar o recadastramento.</p>
          <Button variant="outline" onClick={() => void carregar()}>Tentar novamente</Button>
        </CardContent></Card>
      )}

      {estado && !estado.campanha && (
        <Card><CardContent className="p-4 sm:p-6 text-center text-muted-foreground">
          Não há recadastramento aberto no momento. Quando o RH liberar, o envio dos documentos aparece aqui.
        </CardContent></Card>
      )}

      {estado?.campanha && (
        <>
          <Card className="mb-4">
            <CardContent className="p-4 sm:p-6 space-y-2">
              <div className="font-medium">{estado.campanha.titulo}</div>
              {estado.campanha.prazo && <div className="text-sm text-muted-foreground">Prazo para envio: {exibirData(estado.campanha.prazo)}</div>}
              {estado.bloqueio ? (
                <div className="flex items-start gap-2 text-sm" data-testid="recad-travado">
                  {estado.envio?.status === "concluido" && estado.campanha.status === "aberta"
                    ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                    : <Lock className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" />}
                  <span>{estado.bloqueio}</span>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Envie seus documentos atualizados e, ao terminar, clique em "Concluir envio". Depois de concluir, não é mais possível alterar.
                </p>
              )}
            </CardContent>
          </Card>

          {liberado && (
            <Card className="mb-4">
              <CardHeader><CardTitle className="text-base">Enviar documento</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="recad-tipo">Documento</Label>
                    <select id="recad-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background">
                      {TIPOS_DOCUMENTO_ADMISSAO.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  {tipo === "Outros" && (
                    <div>
                      <Label htmlFor="recad-outro">Nome do documento</Label>
                      <Input id="recad-outro" value={tipoOutro} onChange={(e) => setTipoOutro(e.target.value)} maxLength={120} placeholder="Ex: Declaração de residência" />
                    </div>
                  )}
                </div>
                <div>
                  <Label htmlFor="recad-arquivo">Arquivo</Label>
                  <Input id="recad-arquivo" type="file" ref={arquivoRef} accept="application/pdf,image/jpeg,image/png,image/webp" />
                  <p className="text-xs text-muted-foreground mt-1">PDF ou imagem (JPG, PNG, WebP), até 10 MB.</p>
                </div>
                <Button onClick={enviar} disabled={enviando}><Upload className="w-4 h-4 mr-1" />{enviando ? "Enviando..." : "Enviar documento"}</Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Documentos enviados ({docs.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {docs.length === 0 && <p className="text-sm text-muted-foreground">Nenhum documento enviado ainda.</p>}
              {docs.map((d) => (
                <div key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center rounded-md border p-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">{d.tipo_documento}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${SELO[d.status].classe}`}>{SELO[d.status].texto}</span>
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{d.arquivo_nome} · {new Date(d.created_at).toLocaleDateString("pt-BR")}</div>
                    {d.status === "recusado" && d.observacao && <div className="text-xs text-destructive mt-1">Motivo: {d.observacao}</div>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => ver(d)}><Eye className="w-4 h-4 mr-1" />Ver</Button>
                    {liberado && d.status === "pendente" && (
                      <Button size="icon" variant="ghost" onClick={() => excluir(d)} aria-label={`Excluir ${d.tipo_documento}`} title="Excluir">
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {liberado && (
                <div className="pt-2">
                  <Button onClick={pedirConclusao} disabled={docs.length === 0}><CheckCircle2 className="w-4 h-4 mr-1" />Concluir envio</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <AlertDialog open={confirmar} onOpenChange={(v) => { if (!concluindo) setConfirmar(v); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Concluir o envio?</AlertDialogTitle>
            <AlertDialogDescription>
              Depois de concluir, você não poderá mais enviar nem excluir documentos deste recadastramento. Confira se enviou tudo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={concluindo}>Voltar</AlertDialogCancel>
            <AlertDialogAction disabled={concluindo} onClick={(e) => { e.preventDefault(); void concluir(); }}>
              {concluindo ? "Concluindo..." : "Concluir envio"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PortalLayout>
  );
}
