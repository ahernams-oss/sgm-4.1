import { useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { resumoItensPlano, valorItem, quantidadeDigitada, type ItemPlano } from "@/lib/itensPlanoManutencao";

export interface ItemCatalogoContrato { codigo: string; descricao: string; unidade: string; tipo: string; valor: number }

export const brl = (v: number) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Itens e valores de uma atividade, buscados na tabela de preços do contrato do cliente. */
export default function ItensContratoPlano({ itens, onChange, catalogo, bdi, tabela }: {
  itens: ItemPlano[];
  onChange: (itens: ItemPlano[]) => void;
  catalogo: ItemCatalogoContrato[];
  bdi: number;
  /** Rótulo da tabela do contrato (ex.: "03/2026"); vazio quando o contrato não tem tabela configurada. */
  tabela: string;
}) {
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(7);

  const resultados = useMemo(() => {
    const bruto = busca.trim();
    if (!bruto) return [];
    const termos = semAcento(bruto.replace(/^\*/, "")).split(/\s+/).filter(Boolean);
    return catalogo.filter((c) => {
      const texto = semAcento(`${c.codigo} ${c.descricao}`);
      return termos.every((t) => texto.includes(t));
    });
  }, [busca, catalogo]);
  const pag = paginate(resultados, pagina, porPagina);
  const resumo = resumoItensPlano(itens, bdi);

  const adicionar = (c: ItemCatalogoContrato) => {
    if (itens.some((i) => i.codigo === c.codigo)) return;
    onChange([...itens, { id: crypto.randomUUID(), codigo: c.codigo, descricao: c.descricao, unidade: c.unidade, valorUnitario: c.valor, quantidade: 1 }]);
  };

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Label>Itens e valores (tabela do contrato)</Label>
        <span className="text-xs text-muted-foreground">
          {tabela ? `Tabela ${tabela} • BDI ${resumo.bdi.toLocaleString("pt-BR")}%` : "Contrato sem tabela de preços configurada"}
        </span>
      </div>

      {tabela ? (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }}
            placeholder="Busque pelo código ou pela descrição (digite * para listar todos)" />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Informe o mês e o ano da tabela no contrato deste cliente para buscar os itens e os valores.
        </p>
      )}

      {busca.trim() !== "" && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Un.</TableHead>
                <TableHead>Tipo</TableHead><TableHead className="text-right">Valor Unit.</TableHead><TableHead className="w-[110px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pag.paginated.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="py-3 text-center text-muted-foreground">Nenhum item encontrado na tabela do contrato.</TableCell></TableRow>
              ) : pag.paginated.map((c) => {
                const jaTem = itens.some((i) => i.codigo === c.codigo);
                return (
                  <TableRow key={c.codigo}>
                    <TableCell className="font-mono text-xs">{c.codigo}</TableCell>
                    <TableCell className="text-xs">{c.descricao}</TableCell>
                    <TableCell className="text-xs">{c.unidade}</TableCell>
                    <TableCell className="text-xs">{c.tipo}</TableCell>
                    <TableCell className="whitespace-nowrap text-right text-xs">{brl(c.valor)}</TableCell>
                    <TableCell>
                      <Button type="button" size="sm" disabled={jaTem} onClick={() => adicionar(c)}>{jaTem ? "Adicionado" : "Adicionar"}</Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <div className="border-t px-2">
            <PaginationControls currentPage={pag.safePage} totalItems={resultados.length} onPageChange={setPagina}
              pageSize={porPagina} onPageSizeChange={(s) => { setPorPagina(s); setPagina(1); }} />
          </div>
        </div>
      )}

      {itens.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Un.</TableHead>
              <TableHead className="text-right">Vl. Unit.</TableHead><TableHead className="w-[110px]">Qtd. prevista</TableHead>
              <TableHead className="text-right">Vl. Total</TableHead><TableHead className="w-[40px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {itens.map((i) => (
              <TableRow key={i.id}>
                <TableCell className="font-mono text-xs">{i.codigo}</TableCell>
                <TableCell className="text-xs">{i.descricao}</TableCell>
                <TableCell className="text-xs">{i.unidade}</TableCell>
                <TableCell className="whitespace-nowrap text-right text-xs">{brl(i.valorUnitario)}</TableCell>
                <TableCell>
                  <Input type="number" min={0} step="any" className="h-8 text-xs" value={i.quantidade}
                    aria-label={`Quantidade prevista de ${i.codigo}`}
                    onChange={(e) => onChange(itens.map((x) => x.id === i.id ? { ...x, quantidade: quantidadeDigitada(e.target.value) } : x))} />
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-xs">{brl(valorItem(i.valorUnitario, i.quantidade))}</TableCell>
                <TableCell>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Remover ${i.codigo}`} onClick={() => onChange(itens.filter((x) => x.id !== i.id))}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {itens.length > 0 && <ResumoValores resumo={resumo} />}
    </div>
  );
}

export function ResumoValores({ resumo }: { resumo: { itens: number; bdi: number; valorBdi: number; total: number } }) {
  return (
    <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
      <span>Itens: <strong>{brl(resumo.itens)}</strong></span>
      <span>BDI ({resumo.bdi.toLocaleString("pt-BR")}%): <strong>{brl(resumo.valorBdi)}</strong></span>
      <span>Total: <strong>{brl(resumo.total)}</strong></span>
    </div>
  );
}
