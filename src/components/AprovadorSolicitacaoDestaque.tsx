import { BadgeCheck } from "lucide-react";
import { aprovadorDaSolicitacao } from "@/lib/aprovadorSolicitacao";

/** Faixa de destaque com quem aprovou a SS; some enquanto não houver aprovação. */
export function AprovadorSolicitacaoDestaque({ historico }: { historico?: { situacao?: string; usuario?: string; data?: string }[] | null }) {
  const aprovacao = aprovadorDaSolicitacao(historico);
  if (!aprovacao) return null;
  const quando = aprovacao.data ? new Date(aprovacao.data) : null;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-green-600/40 bg-green-50 p-3 dark:bg-green-950/30">
      <BadgeCheck className="h-8 w-8 shrink-0 text-green-600" />
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-green-700 dark:text-green-400">Aprovado por</p>
        <p className="text-base font-bold leading-tight break-words">{aprovacao.nome}</p>
        {quando && !Number.isNaN(quando.getTime()) && (
          <p className="text-xs text-muted-foreground">em {quando.toLocaleString("pt-BR")}</p>
        )}
      </div>
    </div>
  );
}
