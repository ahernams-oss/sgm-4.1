import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ehDescontoLicitacao, SIGLA_BDI, SIGLA_DESCONTO, SIGNIFICADO_DESCONTO } from "@/lib/siglaBdi";

/** Sigla do BDI nos quadros de valores: com percentual negativo vira "DCL", com o significado ao passar o mouse ou focar. */
export function SiglaBdi({ percentual }: { percentual: unknown }) {
  if (!ehDescontoLicitacao(percentual)) return <>{SIGLA_BDI}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="cursor-help underline decoration-dotted underline-offset-2">{SIGLA_DESCONTO}</span>
      </TooltipTrigger>
      <TooltipContent>{SIGNIFICADO_DESCONTO}</TooltipContent>
    </Tooltip>
  );
}
