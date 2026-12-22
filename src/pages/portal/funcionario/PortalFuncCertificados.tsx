import { useEffect, useRef, useState } from "react";
import PortalLayout from "@/components/portal/PortalLayout";
import { portalCall, fileToBase64 } from "@/lib/portalClient";
import { abrirCopiaMemoria, urlDeBase64 } from "@/lib/arquivoPrivado";
import { dataCertificado, erroEnvioCertificado, type CertificadoFuncionario } from "@/lib/certificadosFuncionario";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Award, Eye, Plus, Trash2 } from "lucide-react";

export default function PortalFuncCertificados() {
  const [lista, setLista] = useState<CertificadoFuncionario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [instituicao, setInstituicao] = useState("");
  const [cargaHoraria, setCargaHoraria] = useState("");
  const [dataConclusao, setDataConclusao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [excluir, setExcluir] = useState<CertificadoFuncionario | null>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);

  const carregar = () => {
    setCarregando(true);
    setFalha(false);
    portalCall<{ certificados: CertificadoFuncionario[] }>("func-certificados-list")
      .then((r) => setLista(r.certificados))
      .catch(() => setFalha(true))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const limpar = () => {
    setTitulo(""); setInstituicao(""); setCargaHoraria(""); setDataConclusao("");
    if (arquivoRef.current) arquivoRef.current.value = "";
  };

  const enviar = async () => {
    const arquivo = arquivoRef.current?.files?.[0] ?? null;
    const erro = erroEnvioCertificado({ titulo, arquivo: arquivo ? { tamanho: arquivo.size, tipo: arquivo.type } : null });
    if (erro) { toast.error(erro); return; }
    if (!arquivo) return;
    setSalvando(true);
    try {
      await portalCall("func-certificado-enviar", {
        titulo, instituicao, carga_horaria: cargaHoraria, data_conclusao: dataConclusao,
        arquivo_base64: await fileToBase64(arquivo), nome_arquivo: arquivo.name,
      });
      toast.success("Certificado enviado.");
      setAberto(false);
      limpar();
      carregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar o certificado.");
    } finally { setSalvando(false); }
  };

  const ver = async (c: CertificadoFuncionario) => {
    try {
      const { base64, nome } = await portalCall<{ base64?: string; nome?: string }>("func-certificado-arquivo", { id: c.id });
      if (!base64) throw new Error("Arquivo não disponível.");
      if (!abrirCopiaMemoria(urlDeBase64(base64, nome || c.arquivo_nome), nome || c.arquivo_nome)) {
        toast.error("O navegador bloqueou a nova aba. Permita pop-ups para ver o certificado.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir o certificado.");
    }
  };

  const confirmarExclusao = async () => {
    if (!excluir) return;
    try {
      await portalCall("func-certificado-excluir", { id: excluir.id });
      toast.success("Certificado excluído.");
      carregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível excluir o certificado.");
    } finally { setExcluir(null); }
  };

  return (
    <PortalLayout requireTipo="funcionario">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h1 className="text-xl sm:text-2xl font-semibold">Meus Certificados</h1>
        <Button onClick={() => setAberto(true)}><Plus className="w-4 h-4 mr-1" />Anexar certificado</Button>
      </div>

      {carregando && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {falha && (
        <Card><CardContent role="alert" className="p-4 sm:p-6 text-center space-y-3">
          <p className="text-sm text-destructive">Não foi possível carregar seus certificados.</p>
          <Button variant="outline" onClick={carregar}>Tentar novamente</Button>
        </CardContent></Card>
      )}
      {!carregando && !falha && lista.length === 0 && (
        <Card><CardContent className="p-4 sm:p-6 text-center text-muted-foreground space-y-3">
          <p>Anexe aqui os certificados dos cursos que você realizou. Eles ficam disponíveis no seu cadastro para o RH.</p>
          <Button variant="outline" onClick={() => setAberto(true)}><Plus className="w-4 h-4 mr-1" />Anexar o primeiro certificado</Button>
        </CardContent></Card>
      )}

      <div className="space-y-2">
        {lista.map((c) => (
          <Card key={c.id}>
            <CardContent className="p-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
              <div className="min-w-0">
                <div className="font-medium flex items-center gap-2">
                  <Award className="w-4 h-4 shrink-0 text-primary" />
                  <span className="truncate">{c.titulo}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {[c.instituicao, c.carga_horaria ? `${c.carga_horaria} h` : null,
                    c.data_conclusao ? `Concluído em ${dataCertificado(c.data_conclusao)}` : null].filter(Boolean).join(" · ") || "Sem detalhes informados"}
                </div>
                <div className="text-xs text-muted-foreground truncate">{c.arquivo_nome}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button size="sm" variant="outline" onClick={() => ver(c)}><Eye className="w-4 h-4 mr-1" />Ver</Button>
                <Button size="icon" variant="ghost" onClick={() => setExcluir(c)} aria-label={`Excluir certificado ${c.titulo}`}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={aberto} onOpenChange={(v) => { if (!salvando) setAberto(v); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Anexar certificado</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="cert-titulo">Nome do curso *</Label><Input id="cert-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} placeholder="Ex: NR-10 Básico" /></div>
            <div><Label htmlFor="cert-inst">Instituição</Label><Input id="cert-inst" value={instituicao} onChange={(e) => setInstituicao(e.target.value)} maxLength={200} placeholder="Ex: SENAI" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="cert-carga">Carga horária (h)</Label><Input id="cert-carga" inputMode="numeric" value={cargaHoraria} onChange={(e) => setCargaHoraria(e.target.value)} maxLength={40} placeholder="Ex: 40" /></div>
              <div><Label htmlFor="cert-data">Data de conclusão</Label><Input id="cert-data" type="date" value={dataConclusao} onChange={(e) => setDataConclusao(e.target.value)} /></div>
            </div>
            <div>
              <Label htmlFor="cert-arquivo">Arquivo do certificado *</Label>
              <Input id="cert-arquivo" type="file" ref={arquivoRef} accept="application/pdf,image/jpeg,image/png,image/webp" />
              <p className="text-xs text-muted-foreground mt-1">PDF ou imagem (JPG, PNG, WebP), até 5 MB.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)} disabled={salvando}>Cancelar</Button>
            <Button onClick={enviar} disabled={salvando}>{salvando ? "Enviando..." : "Enviar certificado"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluir} onOpenChange={(v) => { if (!v) setExcluir(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir certificado?</AlertDialogTitle>
            <AlertDialogDescription>"{excluir?.titulo}" será removido do seu cadastro. Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusao}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PortalLayout>
  );
}
