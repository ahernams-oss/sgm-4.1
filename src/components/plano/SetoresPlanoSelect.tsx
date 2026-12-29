import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { filtrarOpcoesBusca } from "@/components/BuscaSelect";
import { alternarSetor, rotuloSetor, type SetorPlano } from "@/lib/localSetoresPlano";

/** Lista com busca para marcar um ou mais setores do local escolhido na atividade. */
export default function SetoresPlanoSelect({ opcoes, selecionados, onChange, disabled, placeholder }: {
  opcoes: SetorPlano[]; selecionados: SetorPlano[]; onChange: (s: SetorPlano[]) => void;
  disabled?: boolean; placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState("");
  const marcados = useMemo(() => new Set(selecionados.map(s => s.setor_id)), [selecionados]);
  const visiveis = useMemo(() => {
    const ids = new Set(filtrarOpcoesBusca(opcoes.map(o => ({ id: o.setor_id, descricao: rotuloSetor(o) })), busca).map(o => o.id));
    return opcoes.filter(o => ids.has(o.setor_id));
  }, [opcoes, busca]);
  const todosVisiveisMarcados = visiveis.length > 0 && visiveis.every(o => marcados.has(o.setor_id));
  const alternarVisiveis = () => {
    if (todosVisiveisMarcados) { const ids = new Set(visiveis.map(o => o.setor_id)); onChange(selecionados.filter(s => !ids.has(s.setor_id))); }
    else onChange([...selecionados, ...visiveis.filter(o => !marcados.has(o.setor_id))]);
  };
  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={n => { setOpen(n); setBusca(""); }}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" aria-label="Setores" disabled={disabled}
            className="h-auto min-h-10 w-full justify-between gap-2 text-left font-normal">
            <span className={cn("min-w-0 whitespace-normal break-words", selecionados.length === 0 && "text-muted-foreground")}>
              {selecionados.length === 0 ? placeholder : selecionados.length === 1 ? "1 setor selecionado" : `${selecionados.length} setores selecionados`}
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Digite o pavimento ou o setor..." value={busca} onValueChange={setBusca} />
            <CommandList className="max-h-72">
              <CommandEmpty>Nada encontrado.</CommandEmpty>
              <CommandGroup>
                {visiveis.map(o => (
                  <CommandItem key={o.setor_id} value={o.setor_id} onSelect={() => onChange(alternarSetor(selecionados, o))} className="gap-2">
                    <Check className={cn("h-4 w-4 shrink-0", marcados.has(o.setor_id) ? "opacity-100" : "opacity-0")} />
                    <span className="whitespace-normal break-words">{rotuloSetor(o)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
              <span>{selecionados.length} de {opcoes.length} marcado(s)</span>
              {visiveis.length > 0 && (
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={alternarVisiveis}>
                  {todosVisiveisMarcados ? "Desmarcar listados" : "Marcar listados"}
                </Button>
              )}
            </div>
          </Command>
        </PopoverContent>
      </Popover>
      {selecionados.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selecionados.map(s => (
            <Badge key={s.setor_id} variant="secondary" className="gap-1 font-normal">
              <span className="whitespace-normal break-words">{rotuloSetor(s)}</span>
              <button type="button" aria-label={`Remover ${rotuloSetor(s)}`} onClick={() => onChange(alternarSetor(selecionados, s))}>
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
