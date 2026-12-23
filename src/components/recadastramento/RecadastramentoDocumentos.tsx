import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Download, Eye, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { abrirArquivoPrivado } from "@/lib/arquivoPrivado";
import { registrarAuditoria } from "@/lib/auditoria";
import { BUCKET_RECADASTRAMENTO, type DocumentoRecadastramento, type StatusDocumentoRecadastramento } from "@/lib/recadastramentoFuncionarios";

type Linha = DocumentoRecadastramento & { funcionarios_recadastramento?: { titulo?: string | null } | null };

const SELO: Record<StatusDocumentoRecadastramento, { texto: string; classe: string }> = {
  pendente: { texto: "Aguardando conferência", classe: "bg-muted text-muted-foreground" },
  aprovado: { texto: "Aprovado", classe: "bg-primary/10 text-primary" },
  recusado: { texto: "Recusado", classe: "bg-destructive/10 text-destructive" },
};

/**
 * Documentos que o funcionário enviou no recadastramento. Quem pode editar funcionários
 * aprova ou recusa cada um; a recusa exige motivo e devolve o envio ao funcionário.
 */
export function RecadastramentoDocumentos({ funcionarioId, campanhaId, podeConferir, revisor, onConferido }: {
  funcionarioId?: string | undefined; campanhaId?: string | undefined; podeConferir: boolean; revisor: string; onConferido?: () => void;
}) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [recusar, setRecusar] = useState<Linha | null>(null);
  const [motivo, setMotivo] = useState("");
  const { data: docs = [], isLoading, isError, refetch } = useQuery({
    enabled: !!funcionarioId,
    queryKey: ["funcionarios_recadastramento_documentos", funcionarioId, campanhaId ?? "todas"],
    queryFn: async () => {
      let q = (supabase as any).from("funcionarios_recadastramento_documentos")
        .select("id, campanha_id, tipo_documento, arquivo_nome, arquivo_path, status, observacao, revisado_por, revisado_em, created_at, funcionarios_recadastramento(titulo)")
        .eq("funcionario_id", funcionarioId).order("created_at", { ascending: false });
      if (campanhaId) q = q.eq("campanha_id", campanhaId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Linha[];
    },
  });

  const abrir = async (d: Linha, baixar: boolean) => {
    if (!d.arquivo_path) return;
    setOcupado(d.id);
    try {
      if (!(await abrirArquivoPrivado(BUCKET_RECADASTRAMENTO, d.arquivo_path, d.arquivo_nome, baixar))) toast.error("Não foi possível abrir o documento.");
    } finally { setOcupado(null); }
  };

  const conferir = async (d: Linha, status: "aprovado" | "recusado", observacao: string | null) => {
    setOcupado(d.id);
    try {
      const { data, error } = await (supabase as any).from("funcionarios_recadastramento_documentos")
        .update({ status, observacao, revisado_por: revisor || null }).eq("id", d.id).select("id");
      if (error || !data?.length) { toast.error("Não foi possível salvar a conferência. Verifique sua permissão."); return false; }
      registrarAuditoria({ modulo: "funcionarios_recadastramento", acao: "update", entidadeId: d.id, dadosDepois: { tipo_documento: d.tipo_documento, status, observacao, funcionario_id: funcionarioId } });
      toast.success(status === "aprovado" ? "Documento aprovado." : "Documento recusado. O funcionário pode reenviar.");
      await refetch();
      onConferido?.();
      return true;
    } finally { setOcupado(null); }
  };

  const confirmarRecusa = async () => {
    if (!recusar) return;
    if (!motivo.trim()) { toast.error("Informe o motivo da recusa."); return; }
    if (await conferir(recusar, "recusado", motivo.trim())) { setRecusar(null); setMotivo(""); }
  };

  if (!funcionarioId) return <p className="py-6 text-sm text-muted-foreground">Os documentos do recadastramento aparecem aqui depois que o funcionário é cadastrado.</p>;

  return (
    <div className="space-y-3" data-testid="recadastramento-documentos">
      {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {isError && (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          Não foi possível carregar os documentos.
          <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>Tentar novamente</Button>
        </div>
      )}
      {!isLoading && !isError && docs.length === 0 && (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Este funcionário ainda não enviou documentos de recadastramento.</p>
      )}
      {docs.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                {!campanhaId && <TableHead>Recadastramento</TableHead>}
                <TableHead className="text-center">Enviado em</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {docs.map(d => (
                <TableRow key={d.id}>
                  <TableCell>
                    <div className="font-medium">{d.tipo_documento}</div>
                    <div className="text-xs text-muted-foreground">{d.arquivo_nome}</div>
                  </TableCell>
                  {!campanhaId && <TableCell>{d.funcionarios_recadastramento?.titulo || "—"}</TableCell>}
                  <TableCell className="text-center">{new Date(d.created_at).toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell>
                    <span className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${SELO[d.status].classe}`}>{SELO[d.status].texto}</span>
                    {d.status !== "pendente" && d.revisado_por && <div className="text-xs text-muted-foreground mt-1">por {d.revisado_por}</div>}
                    {d.status === "recusado" && d.observacao && <div className="text-xs text-destructive mt-1">Motivo: {d.observacao}</div>}
                  </TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                    <Button type="button" size="sm" variant="ghost" disabled={ocupado === d.id} onClick={() => abrir(d, false)}><Eye className="mr-1 h-4 w-4" />Ver</Button>
                    <Button type="button" size="icon" variant="ghost" disabled={ocupado === d.id} onClick={() => abrir(d, true)} title="Baixar" aria-label={`Baixar ${d.arquivo_nome}`}><Download className="h-4 w-4" /></Button>
                    {podeConferir && d.status !== "aprovado" && (
                      <Button type="button" size="sm" variant="ghost" disabled={ocupado === d.id} onClick={() => conferir(d, "aprovado", null)}><Check className="mr-1 h-4 w-4 text-primary" />Aprovar</Button>
                    )}
                    {podeConferir && d.status !== "recusado" && (
                      <Button type="button" size="sm" variant="ghost" disabled={ocupado === d.id} onClick={() => { setMotivo(""); setRecusar(d); }}><X className="mr-1 h-4 w-4 text-destructive" />Recusar</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!recusar} onOpenChange={(v) => { if (!v && !ocupado) setRecusar(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Recusar {recusar?.tipo_documento}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="recad-motivo">Motivo da recusa *</Label>
            <Textarea id="recad-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} placeholder="Ex: documento ilegível; envie uma foto mais nítida." />
            <p className="text-xs text-muted-foreground">O funcionário vê este motivo no portal e o envio dele é reaberto para reenviar o documento.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={!!ocupado} onClick={() => setRecusar(null)}>Cancelar</Button>
            <Button type="button" variant="destructive" disabled={!!ocupado} onClick={() => void confirmarRecusa()}>{ocupado ? "Salvando..." : "Recusar documento"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
