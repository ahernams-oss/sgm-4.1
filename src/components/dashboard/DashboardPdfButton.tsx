import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { deliverFile } from "@/lib/downloadArquivo";
import { gerarPdfDashboardVisual, nomeArquivoDashboard } from "@/lib/exportDashboardVisual";

/** Gera um PDF com o dashboard como está na tela (indicadores, gráficos e
 *  tabelas, já com os filtros aplicados). Localiza o dashboard a partir do
 *  cabeçalho onde o botão está. */
export default function DashboardPdfButton({ title, context, className, variant = "secondary" }: {
  title: string; context?: string; className?: string; variant?: "secondary" | "outline";
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [gerando, setGerando] = useState(false);
  const gerar = async () => {
    const raiz = ref.current?.closest("[data-dashboard-header], header")?.parentElement;
    if (!raiz || gerando) return;
    setGerando(true);
    const aviso = toast.loading("Preparando o PDF do dashboard...");
    try {
      const blob = await gerarPdfDashboardVisual(raiz, title, context);
      await deliverFile(blob, nomeArquivoDashboard(title));
      toast.success("PDF do dashboard gerado.", { id: aviso });
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível gerar o PDF do dashboard. Tente novamente.", { id: aviso });
    } finally { setGerando(false); }
  };
  return (
    <Button ref={ref} type="button" variant={variant} size="sm" className={className} disabled={gerando} onClick={() => void gerar()}>
      {gerando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />} Dashboard PDF
    </Button>
  );
}
