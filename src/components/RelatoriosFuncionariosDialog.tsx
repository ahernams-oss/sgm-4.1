import { useEffect, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Funcionario } from "@/contexts/FuncionariosContext";
import { baixarRelatorioFuncionariosExcel, type ExameFuncionarioExcel, type ReferenciasFuncionarios, type TipoRelatorioFuncionarios } from "@/lib/funcionariosExcel";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  funcionarios: Funcionario[];
  referencias: ReferenciasFuncionarios;
  filtros: string[];
}

async function carregarExames(): Promise<ExameFuncionarioExcel[]> {
  const todos: ExameFuncionarioExcel[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from("exames_periodicos")
      .select("funcionario_id,tipo_exame,data_realizacao,data_vencimento,resultado,clinica")
      .order("id")
      .range(de, de + 999);
    if (error) throw error;
    todos.push(...((data ?? []) as ExameFuncionarioExcel[]));
    if (!data || data.length < 1000) return todos;
  }
}

export default function RelatoriosFuncionariosDialog({ open, onOpenChange, funcionarios, referencias, filtros }: Props) {
  const [tipo, setTipo] = useState<TipoRelatorioFuncionarios>("situacao");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [dias, setDias] = useState("30");
  const [mes, setMes] = useState(String(new Date().getMonth() + 1));
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!open) { setDataInicio(""); setDataFim(""); setDias("30"); setMes(String(new Date().getMonth() + 1)); setTipo("situacao"); }
  }, [open]);

  const gerar = async () => {
    if (dataInicio && dataFim && dataInicio > dataFim) { toast.error("A data inicial deve ser anterior ou igual à data final."); return; }
    const limite = Number(dias);
    if (tipo === "vencimentos" && (!Number.isInteger(limite) || limite < 0 || limite > 365)) { toast.error("Informe um prazo entre 0 e 365 dias."); return; }
    setGerando(true);
    try {
      const exames = tipo === "vencimentos" ? await carregarExames() : [];
      await baixarRelatorioFuncionariosExcel(tipo, funcionarios, referencias, {
        ...(tipo === "movimentacoes" ? { ...(dataInicio ? { dataInicio } : {}), ...(dataFim ? { dataFim } : {}) } : {}),
        ...(tipo === "vencimentos" ? { dias: limite, exames } : {}),
        ...(tipo === "aniversariantes" ? { mes: Number(mes) } : {}),
        filtros,
      });
      toast.success("Relatório em Excel gerado.");
      onOpenChange(false);
    } catch (e) {
      console.error("Falha ao gerar relatório de funcionários:", e);
      toast.error("Não foi possível gerar o relatório. Tente novamente.");
    } finally { setGerando(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Relatórios de Funcionários em Excel</DialogTitle>
          <DialogDescription>O relatório usará os {funcionarios.length} funcionários da lista filtrada, e não apenas a página exibida.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Relatório</Label>
            <Select value={tipo} onValueChange={v => setTipo(v as TipoRelatorioFuncionarios)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="situacao">Situação e lotação</SelectItem>
                <SelectItem value="movimentacoes">Admissões e desligamentos</SelectItem>
                <SelectItem value="vencimentos">Experiência, NRs e exames</SelectItem>
                <SelectItem value="aniversariantes">Aniversariantes do mês</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {tipo === "situacao" && "Consolidados por status, cliente e cargo, com a lista detalhada."}
              {tipo === "movimentacoes" && "Admissões e desligamentos no período, com tempo de empresa."}
              {tipo === "vencimentos" && "Itens vencidos e próximos do vencimento, ordenados pelo prazo."}
              {tipo === "aniversariantes" && "Aniversariantes ordenados pelo dia, com cliente, cargo e contatos."}
            </p>
          </div>
          {tipo === "movimentacoes" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Data inicial</Label><Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Data final</Label><Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} /></div>
            </div>
          )}
          {tipo === "vencimentos" && (
            <div className="space-y-1.5"><Label>Próximos vencimentos em até (dias)</Label><Input type="number" min={0} max={365} value={dias} onChange={e => setDias(e.target.value)} /><p className="text-xs text-muted-foreground">Os itens já vencidos também serão incluídos.</p></div>
          )}
          {tipo === "aniversariantes" && (
            <div className="space-y-1.5"><Label>Mês</Label><Select value={mes} onValueChange={setMes}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"].map((nome, i) => <SelectItem key={nome} value={String(i + 1)}>{nome}</SelectItem>)}</SelectContent></Select></div>
          )}
          {filtros.length > 0 && <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">{filtros.join(" · ")}</div>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={gerando}>Cancelar</Button>
          <Button type="button" onClick={gerar} disabled={gerando || funcionarios.length === 0}><FileSpreadsheet className="h-4 w-4 mr-2" />{gerando ? "Gerando..." : "Gerar Excel"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
