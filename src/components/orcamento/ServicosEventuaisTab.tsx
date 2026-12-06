import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useClientes } from "@/contexts/ClientesContext";
import { useServicosEventuaisContrato } from "@/hooks/useServicosEventuaisContrato";
import { filtrarEventuaisPorNome, valoresEventuais } from "@/lib/servicosEventuais";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const moeda = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ServicosEventuaisTab({ clienteId }: { clienteId: string }) {
  const { clientes } = useClientes();
  const contratos = clientes.find(cliente => cliente.id === clienteId)?.contratos ?? [];
  const [contratoSelecionado, setContratoSelecionado] = useState("");
  const [busca, setBusca] = useState("");
  const contratoId = contratos.some(contrato => contrato.id === contratoSelecionado)
    ? contratoSelecionado : contratos[0]?.id ?? "";
  const { itens, isLoading, isError, refetch } = useServicosEventuaisContrato(clienteId, contratoId, true);
  const filtrados = useMemo(() => filtrarEventuaisPorNome(itens, busca), [itens, busca]);

  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="contrato-eventuais-orcamento">Contrato</Label>
        <Select value={contratoId} onValueChange={valor => { setContratoSelecionado(valor); setBusca(""); }} disabled={!contratos.length}>
          <SelectTrigger id="contrato-eventuais-orcamento"><SelectValue placeholder="Sem contrato cadastrado" /></SelectTrigger>
          <SelectContent>{contratos.map(contrato => <SelectItem key={contrato.id} value={contrato.id}>{contrato.numero || contrato.id}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="busca-eventuais-orcamento">Serviço eventual</Label>
        <div className="relative">
          <Input id="busca-eventuais-orcamento" value={busca} onChange={evento => setBusca(evento.target.value)} placeholder="Buscar por código ou descrição..." className="pr-9" />
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>
    </div>
    {isLoading ? <p role="status" className="text-sm text-muted-foreground">Carregando serviços eventuais...</p>
      : isError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">Não foi possível carregar os serviços eventuais.<Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></div>
      : !filtrados.length ? <p className="text-sm text-muted-foreground">{!contratoId ? "Nenhum contrato cadastrado para este cliente." : busca.trim() ? "Nenhum serviço eventual encontrado." : "Nenhum serviço eventual cadastrado neste contrato."}</p>
      : <>
        <p className="text-sm text-muted-foreground">{filtrados.length} serviço(s) eventual(is)</p>
        <div className="max-h-96 overflow-auto rounded-md border border-border">
          <Table><TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Un.</TableHead><TableHead className="text-right">Quantidade disponível</TableHead><TableHead className="text-right">Unitário com CITL</TableHead></TableRow></TableHeader>
            <TableBody>{filtrados.map(item => <TableRow key={item.id}>
              <TableCell className="font-mono text-xs">{item.item}</TableCell>
              <TableCell className="min-w-56 whitespace-normal break-words">{item.discriminacao}</TableCell>
              <TableCell>{item.unidade}</TableCell>
              <TableCell className={`text-right ${item.quantidade <= 0 ? "text-destructive" : ""}`}>{item.quantidade.toLocaleString("pt-BR")}</TableCell>
              <TableCell className="whitespace-nowrap text-right">{moeda(item.unitario_com_citl ?? valoresEventuais(1, item.preco_unitario, item.citl_percentual).unitarioComCitl)}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div>
      </>}
  </div>;
}