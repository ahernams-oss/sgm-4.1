import { useMemo, useState } from "react";
import { ChevronsUpDown, Trash2 } from "lucide-react";
import { useClientes } from "@/contexts/ClientesContext";
import { useServicosEventuaisContrato } from "@/hooks/useServicosEventuaisContrato";
import { filtrarEventuaisPorNome, validarQuantidadeEventual, valoresEventuais } from "@/lib/servicosEventuais";
import { alterarQuantidadeEventualOrcamento, criarItemEventualOrcamento, type ItemEventualOrcamento } from "@/lib/eventuaisOrcamento";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const moeda = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface Props {
  clienteId: string;
  selecionados: ItemEventualOrcamento[];
  onChange: (itens: ItemEventualOrcamento[]) => void;
  readOnly: boolean;
}

export default function ServicosEventuaisTab({ clienteId, selecionados, onChange, readOnly }: Props) {
  const { clientes } = useClientes();
  const { toast } = useToast();
  const contratos = clientes.find(cliente => cliente.id === clienteId)?.contratos ?? [];
  const [contratoSelecionado, setContratoSelecionado] = useState(selecionados[0]?.contratoId ?? "");
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(false);
  const contratoId = contratos.some(contrato => contrato.id === contratoSelecionado)
    ? contratoSelecionado : contratos[0]?.id ?? "";
  const { itens, isLoading, isError, refetch } = useServicosEventuaisContrato(clienteId, contratoId, true);
  const filtrados = useMemo(() => filtrarEventuaisPorNome(itens, busca).slice(0, 50), [itens, busca]);
  const subtotal = selecionados.reduce((total, item) => total + item.valorTotal, 0);

  function alterarQuantidade(item: ItemEventualOrcamento, quantidade: number) {
    try {
      const catalogo = item.contratoId === contratoId ? itens.find(registro => registro.id === item.eventualId) : undefined;
      const atualizado = alterarQuantidadeEventualOrcamento(catalogo ? { ...item, saldoDisponivel: catalogo.quantidade } : item, quantidade);
      onChange(selecionados.map(registro => registro.id === item.id ? atualizado : registro));
    } catch (erro) {
      toast({ title: erro instanceof Error ? erro.message : "Quantidade inválida", variant: "destructive" });
    }
  }

  return <div className="space-y-3">
    {!readOnly && <>
      <div className="space-y-2">
        <Label htmlFor="contrato-eventuais-orcamento">Contrato</Label>
        <Select value={contratoId} onValueChange={valor => { setContratoSelecionado(valor); setBusca(""); setAberto(false); }} disabled={!contratos.length}>
          <SelectTrigger id="contrato-eventuais-orcamento"><SelectValue placeholder="Sem contrato cadastrado" /></SelectTrigger>
          <SelectContent>{contratos.map(contrato => <SelectItem key={contrato.id} value={contrato.id}>{contrato.numero || contrato.id}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Popover open={aberto} onOpenChange={setAberto}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="w-full justify-between" disabled={!contratoId || isLoading || isError}>
            <span>{isLoading ? "Carregando serviços eventuais..." : "Adicionar serviço eventual..."}</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[600px] max-w-[calc(100vw-2rem)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Buscar por código ou descrição..." value={busca} onValueChange={setBusca} />
            <CommandList>
              <CommandEmpty>Nenhum serviço eventual encontrado</CommandEmpty>
              <CommandGroup>{filtrados.map(item => {
                const jaAdicionado = selecionados.some(registro => registro.eventualId === item.id);
                const indisponivel = Boolean(validarQuantidadeEventual(item.quantidade, Math.min(1, item.quantidade)));
                const valor = item.unitario_com_citl ?? valoresEventuais(1, item.preco_unitario, item.citl_percentual).unitarioComCitl;
                return <CommandItem key={item.id} value={item.id} disabled={jaAdicionado || indisponivel} className="cursor-pointer items-start gap-2" onSelect={() => {
                  if (readOnly || jaAdicionado || indisponivel) return;
                  onChange([...selecionados, criarItemEventualOrcamento(item, contratoId, Math.min(1, item.quantidade))]);
                  setAberto(false); setBusca("");
                }}>
                  <span className="font-mono text-xs">{item.item}</span>
                  <span className="min-w-0 flex-1 break-words">{item.discriminacao}<span className="block text-xs text-muted-foreground">{item.unidade} · {jaAdicionado ? "Já adicionado" : indisponivel ? "Saldo indisponível" : `Disponível: ${item.quantidade.toLocaleString("pt-BR")}`}</span></span>
                  <span className="shrink-0 text-xs font-medium">{moeda(valor)}</span>
                </CommandItem>;
              })}</CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {isError && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">Não foi possível carregar os serviços eventuais.<Button type="button" variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></div>}
      {!contratoId && <p className="text-sm text-muted-foreground">Nenhum contrato cadastrado para este cliente.</p>}
    </>}
    {selecionados.length > 0 ? <div className="overflow-x-auto rounded-md border border-border">
      <Table><TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Un.</TableHead><TableHead className="text-right">Disponível</TableHead><TableHead>Qtd.</TableHead><TableHead className="text-right">Unitário com CITL</TableHead><TableHead className="text-right">Total</TableHead>{!readOnly && <TableHead><span className="sr-only">Remover</span></TableHead>}</TableRow></TableHeader>
        <TableBody>{selecionados.map(item => <TableRow key={item.id}>
          <TableCell className="font-mono text-xs">{item.codSco}</TableCell>
          <TableCell className="min-w-48 whitespace-normal break-words">{item.descricao}</TableCell>
          <TableCell>{item.unidade}</TableCell>
          <TableCell className="text-right">{(item.contratoId === contratoId ? itens.find(registro => registro.id === item.eventualId)?.quantidade ?? item.saldoDisponivel : item.saldoDisponivel).toLocaleString("pt-BR")}</TableCell>
          <TableCell><Input aria-label={`Quantidade de ${item.descricao}`} type="number" min="0.01" step="0.01" value={item.quantidade} onChange={evento => alterarQuantidade(item, Number(evento.target.value))} disabled={readOnly} className="h-8 w-24" /></TableCell>
          <TableCell className="whitespace-nowrap text-right">{moeda(item.valorUnitario)}</TableCell>
          <TableCell className="whitespace-nowrap text-right font-medium">{moeda(item.valorTotal)}</TableCell>
          {!readOnly && <TableCell><Button type="button" variant="ghost" size="icon" aria-label={`Remover ${item.descricao}`} className="h-7 w-7 text-destructive" onClick={() => onChange(selecionados.filter(registro => registro.id !== item.id))}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>}
        </TableRow>)}
          <TableRow className="bg-muted/50"><TableCell colSpan={6} className="text-right font-bold">Subtotal Serv. Eventuais:</TableCell><TableCell className="whitespace-nowrap text-right font-bold">{moeda(subtotal)}</TableCell>{!readOnly && <TableCell />}</TableRow>
        </TableBody>
      </Table>
    </div> : <p className="text-sm text-muted-foreground">Nenhum serviço eventual adicionado.</p>}
  </div>;
}
