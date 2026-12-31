import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { filtrarOpcoesBusca, type OpcaoBuscaSelect } from "@/components/BuscaSelect";

export default function BuscaMultiSelect({ values, onValuesChange, options, placeholder = "Selecione...", placeholderBusca = "Digite para buscar...", disabled, label, className, contentClassName, rotuloSelecionados = "clientes selecionados" }: {
  values: string[];
  onValuesChange: (ids: string[]) => void;
  options: OpcaoBuscaSelect[];
  placeholder?: string;
  placeholderBusca?: string;
  disabled?: boolean;
  label?: string;
  className?: string;
  contentClassName?: string;
  /** Texto após a quantidade quando há mais de um item escolhido. */
  rotuloSelecionados?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState("");
  const selecionados = useMemo(() => new Set(values), [values]);
  const resultados = useMemo(() => filtrarOpcoesBusca(options, busca), [options, busca]);
  const primeiroSelecionado = options.find(opcao => opcao.id === values[0]);
  const descricao = values.length === 0
    ? placeholder
    : values.length === 1
      ? primeiroSelecionado?.descricao ?? "1 cliente selecionado"
      : `${values.length} ${rotuloSelecionados}`;

  function alternar(id: string) {
    if (!id) {
      onValuesChange([]);
      return;
    }
    onValuesChange(selecionados.has(id) ? values.filter(valor => valor !== id) : [...values, id]);
  }

  return (
    <Popover open={open} onOpenChange={aberto => { setOpen(aberto); setBusca(""); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} disabled={disabled} className={cn("h-auto min-h-10 w-full justify-between gap-2 text-left font-normal", className)}>
          <span className={cn("min-w-0 whitespace-normal break-words", values.length === 0 && "text-muted-foreground")}>{descricao}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn("w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0 pointer-events-auto", contentClassName)}>
        <Command shouldFilter={false}>
          <CommandInput placeholder={placeholderBusca} value={busca} onValueChange={setBusca} />
          <CommandList className="max-h-72">
            <CommandEmpty>Nada encontrado.</CommandEmpty>
            <CommandGroup>
              {resultados.map(opcao => {
                const marcado = opcao.id ? selecionados.has(opcao.id) : values.length === 0;
                return (
                  <CommandItem key={opcao.id || "todos"} value={opcao.id || "todos"} onSelect={() => alternar(opcao.id)} className="gap-2">
                    <Check className={cn("h-4 w-4 shrink-0", marcado ? "opacity-100" : "opacity-0")} />
                    <span className="whitespace-normal break-words">{opcao.descricao}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">{resultados.length} de {options.length} · {values.length} selecionado(s)</div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
