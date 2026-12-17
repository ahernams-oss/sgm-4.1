import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ContaPagar } from "@/contexts/FinanceiroContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SupervisorPasswordDialog from "./SupervisorPasswordDialog";
import { dadosProrrogacaoTitulo, podeProrrogarTitulo } from "@/lib/prorrogacaoTitulo";
import { supabase } from "@/integrations/supabase/client";
import { registrarAuditoria } from "@/lib/auditoria";
import { toast } from "sonner";

export default function ProrrogarTituloDialog({ conta, podeEditar, onClose }: { conta: ContaPagar | null; podeEditar: boolean; onClose: () => void }) {
  const [novaData, setNovaData] = useState("");
  const [autorizar, setAutorizar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const qc = useQueryClient();
  useEffect(() => { setNovaData(""); setAutorizar(false); }, [conta?.id]);
  const validar = () => {
    if (!conta || !podeProrrogarTitulo(conta.status, podeEditar)) throw new Error("Você não pode prorrogar este título.");
    dadosProrrogacaoTitulo(conta, novaData, "", "");
  };
  return <>
    <Dialog open={!!conta && !autorizar} onOpenChange={(aberto) => { if (!aberto && !salvando) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Prorrogar vencimento</DialogTitle>
          <DialogDescription>Altere apenas o vencimento deste título. Valores, pagamentos e vínculo com a Ordem de Compra serão mantidos.</DialogDescription>
        </DialogHeader>
        {conta && <div className="space-y-3 text-sm">
          <p className="font-medium">{conta.descricao}</p>
          <p>{conta.fornecedor_nome || "—"}</p>
          <p>Vencimento atual: {conta.data_vencimento.split("-").reverse().join("/")}</p>
          <label htmlFor="novo-vencimento-titulo" className="block font-medium">Novo vencimento</label>
          <Input id="novo-vencimento-titulo" type="date" value={novaData} min={conta.data_vencimento} onChange={(e) => setNovaData(e.target.value)} />
          <p className="text-xs text-muted-foreground">Informe uma data posterior à atual. A prorrogação exige a autorização existente de supervisão e será registrada na observação do título.</p>
        </div>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => { try { validar(); setAutorizar(true); } catch (e) { toast.error(e instanceof Error ? e.message : "Verifique o vencimento."); } }}>Continuar para autorização</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <SupervisorPasswordDialog open={!!conta && autorizar} onOpenChange={(aberto) => { if (!aberto) setAutorizar(false); }}
      titulo="Autorizar prorrogação"
      descricao={`Confirme a alteração do vencimento para ${novaData.split("-").reverse().join("/")}. Informe a justificativa e as credenciais de supervisão.`}
      onAuthorized={async ({ email, justificativa }) => {
        setSalvando(true);
        try {
          validar();
          if (!conta) return;
          const alteracao = dadosProrrogacaoTitulo(conta, novaData, email, justificativa);
          let consulta = supabase.from("fin_contas_pagar")
            .update(alteracao).eq("id", conta.id).eq("data_vencimento", conta.data_vencimento)
            .eq("status", conta.status);
          const atualizadaEm = (conta as ContaPagar & { updated_at?: string }).updated_at;
          if (atualizadaEm) consulta = consulta.eq("updated_at", atualizadaEm);
          const { data, error } = await consulta.select("id").maybeSingle();
          if (error || !data) throw new Error("Não foi possível prorrogar. Atualize a lista e confira sua permissão antes de tentar novamente.");
          registrarAuditoria({ modulo: "fin_contas_pagar", acao: "update", entidadeId: conta.id, dadosAntes: conta, dadosDepois: { ...conta, ...alteracao } });
          await qc.invalidateQueries({ queryKey: ["fin_contas_pagar"] });
          toast.success("Vencimento prorrogado com sucesso. Se o título sair do período exibido, localize-o pelo filtro de vencimento.");
          onClose();
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Erro ao prorrogar vencimento.");
        } finally { setSalvando(false); }
      }} />
  </>;
}