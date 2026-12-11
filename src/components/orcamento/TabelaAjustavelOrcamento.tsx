import { useId, useRef, useState, type ReactNode } from "react";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Settings2 } from "lucide-react";

interface Coluna { nome: string; largura: number; minimo: number }
type Alinhamento = "left" | "center" | "right";

export default function TabelaAjustavelOrcamento({ comTabela = false, comAcoes, children }: {
  comTabela?: boolean; comAcoes: boolean; children: ReactNode;
}) {
  const id = useId();
  const colunas: Coluna[] = [
    { nome: "Família", largura: 160, minimo: 100 },
    { nome: "Código", largura: 130, minimo: 100 },
    ...(comTabela ? [{ nome: "Tabela", largura: 110, minimo: 90 }] : []),
    { nome: "Descrição", largura: 350, minimo: 140 },
    { nome: "Unidade", largura: 100, minimo: 90 },
    { nome: "Qtd", largura: 100, minimo: 90 },
    { nome: "Valor Unit.", largura: 130, minimo: 110 },
    { nome: "Total", largura: 160, minimo: 130 },
  ];
  const [larguras, setLarguras] = useState<number[]>(() => colunas.map(c => c.largura));
  const [alinhamentos, setAlinhamentos] = useState<Alinhamento[]>(() => colunas.map(() => "left"));
  const arraste = useRef<{ indice: number; x: number; largura: number } | null>(null);
  const ajustar = (indice: number, valor: number) => {
    if (!Number.isFinite(valor)) return;
    const coluna = colunas[indice];
    if (!coluna) return;
    setLarguras(prev => prev.map((largura, i) => i === indice ? Math.max(coluna.minimo, Math.min(1200, valor)) : largura));
  };
  const seletor = `table[data-ajuste-orcamento="${id}"]`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Arraste as divisões do cabeçalho para ajustar a largura.</p>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" size="sm" variant="outline"><Settings2 className="mr-2 h-4 w-4" />Ajustar colunas</Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(420px,calc(100vw-32px))] max-h-[70vh] overflow-y-auto">
            <p className="font-semibold mb-3">Largura e alinhamento</p>
            <div className="grid grid-cols-[1fr_80px_120px] items-center gap-2 text-xs mb-2">
              <span>Coluna</span><span>Largura (px)</span><span>Alinhamento</span>
            </div>
            {colunas.map((coluna, indice) => (
              <div key={coluna.nome} className="grid grid-cols-[1fr_80px_120px] items-center gap-2 mb-2">
                <span className="text-sm">{coluna.nome}</span>
                <Input aria-label={`Largura de ${coluna.nome}`} type="number" min={coluna.minimo} max={1200} value={larguras[indice] ?? coluna.largura} onChange={e => ajustar(indice, e.target.valueAsNumber)} className="h-8" />
                <select aria-label={`Alinhamento de ${coluna.nome}`} value={alinhamentos[indice] ?? "left"} onChange={e => {
                  const valor = e.target.value as Alinhamento;
                  setAlinhamentos(prev => prev.map((a, i) => i === indice ? valor : a));
                }} className="h-8 w-full rounded-md border border-input bg-background text-foreground px-2 text-xs focus-visible:outline-2 focus-visible:outline-ring">
                  <option value="left">À esquerda</option><option value="center">Ao centro</option><option value="right">À direita</option>
                </select>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => {
              setLarguras(colunas.map(c => c.largura)); setAlinhamentos(colunas.map(() => "left"));
            }}>Restaurar colunas</Button>
            <p className="text-xs text-muted-foreground mt-2">Ajustes apenas nesta janela. Não alteram os valores nem os arquivos exportados.</p>
          </PopoverContent>
        </Popover>
      </div>
      <style>{colunas.map((_, indice) => {
        const nth = indice + 1;
        const alinhamento = alinhamentos[indice] ?? "left";
        return `${seletor} th:nth-child(${nth}), ${seletor} tbody tr:not([data-subtotal]) td:nth-child(${nth}), ${seletor} tbody tr:not([data-subtotal]) td:nth-child(${nth}) input {text-align:${alinhamento};}
          ${seletor} tbody tr:not([data-subtotal]) td:nth-child(${nth}) input {width:100%;min-width:0;}`;
      }).join("\n")}</style>
      <div className="border rounded-md overflow-hidden">
        <Table data-ajuste-orcamento={id} className="table-fixed" style={{ width: larguras.reduce((s, l) => s + l, 0) + (comAcoes ? 48 : 0), minWidth: "100%" }}>
          <colgroup>{colunas.map((c, i) => <col key={c.nome} style={{ width: larguras[i] ?? c.largura }} />)}{comAcoes && <col style={{ width: 48 }} />}</colgroup>
          <TableHeader><TableRow>
            {colunas.map((coluna, indice) => (
              <TableHead key={coluna.nome} className="relative pr-4">
                {coluna.nome}
                <div role="separator" aria-label={`Redimensionar ${coluna.nome}`} aria-orientation="vertical" aria-valuemin={coluna.minimo} aria-valuemax={1200} aria-valuenow={larguras[indice] ?? coluna.largura} tabIndex={0}
                  className="absolute inset-y-1 right-0 w-2 cursor-col-resize touch-none select-none border-r-2 border-table-header-foreground/40 focus-visible:outline-2 focus-visible:outline-ring"
                  onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); arraste.current = { indice, x: e.clientX, largura: larguras[indice] ?? coluna.largura }; }}
                  onPointerMove={e => { const inicio = arraste.current; if (inicio?.indice === indice) ajustar(indice, inicio.largura + e.clientX - inicio.x); }}
                  onPointerUp={e => { arraste.current = null; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }}
                  onPointerCancel={() => { arraste.current = null; }}
                  onLostPointerCapture={() => { arraste.current = null; }}
                  onKeyDown={e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); ajustar(indice, (larguras[indice] ?? coluna.largura) + (e.key === "ArrowRight" ? 10 : -10)); } }} />
              </TableHead>
            ))}
            {comAcoes && <TableHead><span className="sr-only">Ações</span></TableHead>}
          </TableRow></TableHeader>
          {children}
        </Table>
      </div>
    </div>
  );
}