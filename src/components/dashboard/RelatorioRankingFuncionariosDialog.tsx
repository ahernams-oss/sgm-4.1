import { useMemo, useState } from "react";
import { FileSpreadsheet, FileText, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { calcularRankingFuncionarios, type CriterioRanking, type OrdemParaRanking } from "@/lib/rankingFuncionariosOs";
import { downloadExcelRankingFuncionarios, downloadPdfRankingFuncionarios } from "@/lib/gerarRelatorioRankingFuncionarios";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ordens já filtradas pelo Dashboard (período, cliente e situação). */
  ordens: ReadonlyArray<OrdemParaRanking>;
  periodoLabel: string;
  filtroLabel: string;
}

const OPCOES: { valor: CriterioRanking; titulo: string; descricao: string }[] = [
  { valor: "pontos", titulo: "Ranking por Pontos", descricao: "Soma dos pontos pela complexidade da OS: Baixa = 1 pt, Média = 3 pts, Alta = 5 pts." },
  { valor: "quantidade", titulo: "Ranking por Quantidade de OS", descricao: "Total de OS de cada funcionário, com concluídas e em aberto." },
];

export default function RelatorioRankingFuncionariosDialog({ open, onOpenChange, ordens, periodoLabel, filtroLabel }: Props) {
  const [criterio, setCriterio] = useState<CriterioRanking>("pontos");
  const [gerando, setGerando] = useState<"pdf" | "excel" | null>(null);
  const linhas = useMemo(() => (open ? calcularRankingFuncionarios(ordens, criterio) : []), [open, ordens, criterio]);

  const gerar = async (formato: "pdf" | "excel") => {
    if (linhas.length === 0) {
      toast.error("Nenhum funcionário com OS nos filtros do Dashboard.");
      return;
    }
    setGerando(formato);
    try {
      const dados = { criterio, linhas, periodoLabel, filtroLabel, totalOs: ordens.length };
      if (formato === "pdf") await downloadPdfRankingFuncionarios(dados);
      else await downloadExcelRankingFuncionarios(dados);
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível gerar o relatório.");
    } finally {
      setGerando(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" /> Relatório de Ranking de Funcionários
          </DialogTitle>
          <DialogDescription>O relatório lista todos os funcionários e segue os filtros aplicados no Dashboard.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label className="text-sm font-medium">Tipo de Relatório</Label>
          <RadioGroup value={criterio} onValueChange={(v) => setCriterio(v as CriterioRanking)} className="gap-2">
            {OPCOES.map((o) => (
              <Label key={o.valor} htmlFor={`ranking-${o.valor}`} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal hover:bg-muted/50">
                <RadioGroupItem id={`ranking-${o.valor}`} value={o.valor} className="mt-0.5" />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">{o.titulo}</span>
                  <span className="block text-xs text-muted-foreground">{o.descricao}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        </div>

        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          <strong className="text-foreground">{linhas.length}</strong> funcionário(s) em <strong className="text-foreground">{ordens.length}</strong> OS — {periodoLabel} | {filtroLabel}
        </p>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="outline" disabled={gerando !== null} onClick={() => gerar("excel")}>
            <FileSpreadsheet className="mr-2 h-4 w-4" /> {gerando === "excel" ? "Gerando..." : "Excel"}
          </Button>
          <Button disabled={gerando !== null} onClick={() => gerar("pdf")}>
            <FileText className="mr-2 h-4 w-4" /> {gerando === "pdf" ? "Gerando..." : "PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
