import { useMemo } from "react";
import { useSco } from "@/contexts/ScoContext";
import type { ItemScoOrcamento } from "@/contexts/OrcamentosContext";
import { agruparItensPorTabela } from "@/lib/blocosTabelaOrcamento";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function QuadrosTabelaOrcamento({ grupos }: { grupos: ReturnType<typeof agruparItensPorTabela<ItemScoOrcamento>> }) {
  const moeda = (valor: number) => Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return <div className="space-y-4 mb-3">
    {grupos.map(grupo => <section key={grupo.tabela} aria-label={`Itens ${grupo.tabela}`}>
      <h5 className="text-sm font-semibold mb-2">{grupo.tabela}</h5>
      <div className="border rounded-md overflow-hidden text-xs">
        <Table>
          <TableHeader><TableRow>
            <TableHead className="text-xs">Código</TableHead>
            <TableHead className="text-xs">Descrição</TableHead>
            <TableHead className="text-xs">Unidade</TableHead>
            <TableHead className="text-xs text-right">Qtd</TableHead>
            <TableHead className="text-xs text-right whitespace-nowrap">Preço Unit.</TableHead>
            <TableHead className="text-xs text-right">Valor</TableHead>
          </TableRow></TableHeader>
          <TableBody>{grupo.itens.map((item, i) => <TableRow key={`${item.id}-${i}`}>
            <TableCell className="text-xs font-mono">{item.codSco || (item as ItemScoOrcamento & { codigo?: string }).codigo}</TableCell>
            <TableCell className="text-xs">{item.descricao}</TableCell>
            <TableCell className="text-xs">{item.unidade || "-"}</TableCell>
            <TableCell className="text-xs text-right">{item.quantidade}</TableCell>
            <TableCell className="text-xs text-right whitespace-nowrap">{moeda(item.valorUnitario)}</TableCell>
            <TableCell className="text-xs text-right whitespace-nowrap">{moeda(item.valorTotal)}</TableCell>
          </TableRow>)}</TableBody>
          <TableFooter><TableRow>
            <TableCell colSpan={5} className="text-right font-bold text-xs">Subtotal {grupo.tabela}:</TableCell>
            <TableCell className="text-right font-bold text-xs whitespace-nowrap">{moeda(grupo.subtotal)}</TableCell>
          </TableRow></TableFooter>
        </Table>
      </div>
    </section>)}
  </div>;
}

export default function BlocosTabelaOrcamento({ itens }: { itens: ItemScoOrcamento[] }) {
  const { scos } = useSco();
  const grupos = useMemo(() => agruparItensPorTabela(itens, scos), [itens, scos]);
  return <QuadrosTabelaOrcamento grupos={grupos} />;
}