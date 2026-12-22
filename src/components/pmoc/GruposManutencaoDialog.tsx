import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { erroNomeGrupo, rotinasPorGrupo, type GrupoManutencaoPmoc } from "@/lib/gruposManutencaoPmoc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";

const CHAVE = ["pmoc_grupos_manutencao"] as const;
const tabela = () => (supabase as any).from("pmoc_grupos_manutencao");

/** Grupos de manutenção cadastrados, em ordem alfabética. */
export function useGruposManutencaoPmoc() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<GrupoManutencaoPmoc[]> => {
      const { data, error } = await tabela().select("id, nome, descricao").order("nome");
      if (error) throw error;
      return ((data ?? []) as any[]).map(r => ({ id: r.id, nome: r.nome ?? "", descricao: r.descricao ?? "" }));
    },
  });
}

export default function GruposManutencaoDialog({ open, onOpenChange, rotinas, podeExcluir }: {
  open: boolean; onOpenChange: (o: boolean) => void; rotinas: { grupoId?: string | null }[]; podeExcluir: boolean;
}) {
  const { data: grupos = [], isError } = useGruposManutencaoPmoc();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluir, setExcluir] = useState<GrupoManutencaoPmoc | null>(null);
  const contagem = rotinasPorGrupo(rotinas);

  const limpar = () => { setNome(""); setDescricao(""); setEditandoId(null); };
  const falha = (titulo: string, erro: any) => toast({
    title: titulo, variant: "destructive",
    description: erro?.code === "23505" ? "Já existe um grupo com esse nome." : "Não foi possível concluir. Tente novamente.",
  });

  const salvar = async () => {
    const problema = erroNomeGrupo(nome, grupos, editandoId);
    if (problema) { toast({ title: problema, variant: "destructive" }); return; }
    setSalvando(true);
    const dados = { nome: nome.trim(), descricao: descricao.trim() };
    const { data, error } = editandoId
      ? await tabela().update(dados).eq("id", editandoId).select("id")
      : await tabela().insert(dados).select("id");
    setSalvando(false);
    if (error || !data?.length) { falha("Grupo não foi salvo", error); return; }
    toast({ title: editandoId ? "Grupo atualizado" : "Grupo cadastrado" });
    limpar();
    qc.invalidateQueries({ queryKey: CHAVE });
  };

  const confirmarExclusao = async () => {
    if (!excluir) return;
    const alvo = excluir;
    setExcluir(null);
    const { data, error } = await tabela().delete().eq("id", alvo.id).select("id");
    if (error || !data?.length) { falha("Grupo não foi excluído", error); return; }
    toast({ title: "Grupo excluído" });
    if (editandoId === alvo.id) limpar();
    qc.invalidateQueries({ queryKey: CHAVE });
    qc.invalidateQueries({ queryKey: ["pmoc_biblioteca_rotinas"] });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={o => { onOpenChange(o); if (!o) limpar(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Grupos de manutenção</DialogTitle>
            <DialogDescription>Cadastre os grupos e depois escolha o grupo de cada rotina da biblioteca.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <div><Label htmlFor="grupo-pmoc-nome">Nome do grupo *</Label><Input id="grupo-pmoc-nome" value={nome} maxLength={80} onChange={e => setNome(e.target.value)} placeholder="Ex: Climatização" /></div>
            <div><Label htmlFor="grupo-pmoc-descricao">Descrição</Label><Input id="grupo-pmoc-descricao" value={descricao} maxLength={200} onChange={e => setDescricao(e.target.value)} /></div>
            <div className="flex gap-2">
              <Button onClick={salvar} disabled={salvando}>{editandoId ? "Salvar alterações" : <><Plus className="mr-1 h-4 w-4" />Adicionar</>}</Button>
              {editandoId && <Button variant="outline" onClick={limpar}>Cancelar</Button>}
            </div>
          </div>
          {isError && <p className="text-sm text-destructive" role="alert">Não foi possível carregar os grupos.</p>}
          <div className="max-h-80 overflow-y-auto rounded-lg border">
            <Table>
              <TableHeader><TableRow><TableHead>Grupo</TableHead><TableHead>Descrição</TableHead><TableHead className="text-right">Rotinas</TableHead><TableHead className="w-24">Ações</TableHead></TableRow></TableHeader>
              <TableBody>
                {grupos.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="py-6 text-center text-muted-foreground">Nenhum grupo cadastrado</TableCell></TableRow>
                ) : grupos.map(g => (
                  <TableRow key={g.id}>
                    <TableCell className="font-medium">{g.nome}</TableCell>
                    <TableCell>{g.descricao || "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">{contagem.get(g.id) ?? 0}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Editar grupo ${g.nome}`} onClick={() => { setEditandoId(g.id); setNome(g.nome); setDescricao(g.descricao); }}><Pencil className="h-4 w-4" /></Button>
                        {podeExcluir && <Button variant="ghost" size="icon" aria-label={`Excluir grupo ${g.nome}`} onClick={() => setExcluir(g)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!excluir} onOpenChange={o => !o && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o grupo "{excluir?.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluir && (contagem.get(excluir.id) ?? 0) > 0
                ? `As ${contagem.get(excluir.id)} rotinas deste grupo continuam na biblioteca, mas ficam sem grupo.`
                : "Nenhuma rotina pertence a este grupo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={confirmarExclusao}>Excluir</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
