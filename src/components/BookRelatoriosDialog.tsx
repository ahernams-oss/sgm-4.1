import { useMemo, useState } from "react";
import { BookOpen, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { TabelaBook } from "@/lib/bookGestaoPessoas";
import { downloadExcelBook, downloadPdfBook } from "@/lib/gerarBookGestaoPessoas";

interface Relatorio<T extends string> { value: T; label: string; desc: string }

interface Props<T extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nome do módulo, usado no título da janela e no cabeçalho dos arquivos. */
  modulo: string;
  grupos: { value: string; label: string; relatorios: Relatorio<T>[] }[];
  /** Monta a tabela do relatório escolhido com os dados já filtrados na tela. */
  montar: (tipo: T) => TabelaBook;
  /** Texto dos filtros aplicados, impresso nos relatórios. */
  filtrosLabel: string;
}

/** Book de relatórios genérico: lista agrupada, orientação do PDF e saída em PDF ou Excel. */
export default function BookRelatoriosDialog<T extends string>({ open, onOpenChange, modulo, grupos, montar, filtrosLabel }: Props<T>) {
  const relatorios = useMemo(() => grupos.flatMap((g) => g.relatorios), [grupos]);
  const [tipo, setTipo] = useState<T | undefined>(relatorios[0]?.value);
  const [orientacao, setOrientacao] = useState<"p" | "l">("l");
  const [gerando, setGerando] = useState<"pdf" | "excel" | null>(null);

  const relatorio = relatorios.find((r) => r.value === tipo);
  const tabela = useMemo<TabelaBook>(() => (open && tipo ? montar(tipo) : { head: [], body: [] }), [open, tipo, montar]);
  const registros = tabela.body.filter((l) => l[0] !== "TOTAL").length;

  const exportar = async (formato: "pdf" | "excel") => {
    if (!relatorio || gerando) return;
    setGerando(formato);
    try {
      const arquivo = { titulo: relatorio.label, tabela, filtros: filtrosLabel, orientacao, modulo };
      await (formato === "pdf" ? downloadPdfBook(arquivo) : downloadExcelBook(arquivo));
      toast.success(`${relatorio.label}: ${formato === "pdf" ? "PDF" : "Excel"} gerado.`);
    } catch (erro) {
      console.error("Falha ao gerar relatório do book:", erro);
      toast.error("Não foi possível gerar o relatório. Tente novamente.");
    } finally {
      setGerando(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5" /> Book de Relatórios — {modulo}</DialogTitle>
          <DialogDescription>Escolha um dos {relatorios.length} relatórios e gere em PDF ou Excel. Os filtros da tela são aplicados.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium mb-2 block">Tipo de Relatório</Label>
            <RadioGroup value={tipo ?? ""} onValueChange={(v) => setTipo(v as T)}>
              <Accordion type="single" collapsible defaultValue={grupos[0]?.value ?? ""} className="border rounded-md px-3">
                {grupos.map((grupo) => (
                  <AccordionItem key={grupo.value} value={grupo.value} className="last:border-b-0">
                    <AccordionTrigger className="gap-2 text-sm hover:no-underline">
                      <span className="flex flex-wrap items-center gap-2 text-left">
                        <span>{grupo.label}</span>
                        <span className="text-xs font-normal text-muted-foreground">({grupo.relatorios.length})</span>
                        {grupo.relatorios.some((r) => r.value === tipo) && <span className="text-xs font-normal text-primary">Selecionado</span>}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-3 pb-1">
                        {grupo.relatorios.map((r) => (
                          <div key={r.value} className="flex items-start gap-2">
                            <RadioGroupItem value={r.value} id={`bookrel-${r.value}`} className="mt-1 shrink-0" />
                            <Label htmlFor={`bookrel-${r.value}`} className="font-normal cursor-pointer flex-1 min-w-0">
                              <div className="font-medium text-sm">{r.label}</div>
                              <div className="text-xs text-muted-foreground">{r.desc}</div>
                            </Label>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </RadioGroup>
          </div>

          <div>
            <Label className="text-sm font-medium mb-2 block">Orientação da Impressão (PDF)</Label>
            <RadioGroup value={orientacao} onValueChange={(v) => setOrientacao(v as "p" | "l")} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center gap-2 border rounded-md p-2">
                <RadioGroupItem value="p" id="bookrel-ori-p" />
                <Label htmlFor="bookrel-ori-p" className="font-normal cursor-pointer flex-1 text-sm">Retrato</Label>
              </div>
              <div className="flex items-center gap-2 border rounded-md p-2">
                <RadioGroupItem value="l" id="bookrel-ori-l" />
                <Label htmlFor="bookrel-ori-l" className="font-normal cursor-pointer flex-1 text-sm">Paisagem</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="text-xs text-muted-foreground bg-muted/40 rounded-md p-2">
            <strong>{registros}</strong> registro(s) em “{relatorio?.label}” — {filtrosLabel}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="outline" onClick={() => exportar("excel")} disabled={!!gerando} className="gap-2">
            {gerando === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel
          </Button>
          <Button onClick={() => exportar("pdf")} disabled={!!gerando} className="gap-2">
            {gerando === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
