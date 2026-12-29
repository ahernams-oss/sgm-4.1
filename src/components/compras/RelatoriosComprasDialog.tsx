import { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, FileSpreadsheet } from "lucide-react";
import { usePedidoCompra, PedidoCompra } from "@/contexts/PedidoCompraContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { useMateriaisServicos } from "@/contexts/MateriaisServicosContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { gerarPdfFinanceiro, gerarExcelFinanceiro, FinReport } from "@/lib/gerarRelatoriosFinanceiros";
import { exibirData } from "@/lib/exibirData";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { rankingItens, totaisPorGrupo, REGISTROS_POR_PAGINA_RELATORIO as POR_PAGINA, type CriterioRanking, type LinhaItemCompra } from "@/lib/rankingCompras";
import { useCategoriasCompras } from "@/contexts/CategoriasComprasContext";
import { codigoCompletoProduto } from "@/lib/codigoProduto";
import BuscaSelect from "@/components/BuscaSelect";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const fmtMoney = (v: number) =>
  (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtNum = (v: number) =>
  (v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export default function RelatoriosComprasDialog({ open, onOpenChange }: Props) {
  const { pedidos } = usePedidoCompra();
  const { requisicoes } = useRequisicaoCompras();
  const { materiais } = useMateriaisServicos();
  const { empresa } = useEmpresa() as any;
  const { grupos, subGrupos, classes, getCodigoCompleto } = useCategoriasCompras();
  const [grupoFiltro, setGrupoFiltro] = useState("todos");
  const [subgrupoFiltro, setSubgrupoFiltro] = useState("todos");

  const [dataIni, setDataIni] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [fornecedorFiltro, setFornecedorFiltro] = useState("todos");
  const [centroCustoFiltro, setCentroCustoFiltro] = useState("todos");
  const [tipoFiltro, setTipoFiltro] = useState<"todos" | "Material" | "Serviço">("todos");
  const [tab, setTab] = useState("itens");
  const [criterio, setCriterio] = useState<CriterioRanking>("valor");
  const [pagina, setPagina] = useState(1);

  // Qualquer troca de filtro, aba ou critério volta para a primeira página.
  useEffect(() => { setPagina(1); }, [dataIni, dataFim, fornecedorFiltro, centroCustoFiltro, tipoFiltro, grupoFiltro, subgrupoFiltro, tab, criterio]);

  // Mapa requisição → centro de custo
  const reqMap = useMemo(() => {
    const m = new Map<string, { nome: string; id: string }>();
    requisicoes.forEach(r => m.set(r.id, { nome: r.centroCustoNome || "Não informado", id: r.centroCusto || "" }));
    return m;
  }, [requisicoes]);

  const fornecedorOptions = useMemo(() => {
    const set = new Map<string, string>();
    pedidos.forEach(p => { if (p.fornecedorId) set.set(p.fornecedorId, p.fornecedorNome); });
    return Array.from(set.entries()).map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [pedidos]);

  const centroCustoOptions = useMemo(() => {
    const set = new Map<string, string>();
    requisicoes.forEach(r => { if (r.centroCusto) set.set(r.centroCusto, r.centroCustoNome || ""); });
    return Array.from(set.entries()).map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [requisicoes]);

  // Pedidos filtrados
  const pedidosFiltrados = useMemo(() => {
    const di = dataIni ? new Date(dataIni + "T00:00:00") : null;
    const df = dataFim ? new Date(dataFim + "T23:59:59") : null;
    return pedidos.filter(p => {
      if (p.status === "Cancelado") return false;
      const d = new Date(p.dataCriacao);
      if (di && d < di) return false;
      if (df && d > df) return false;
      if (fornecedorFiltro !== "todos" && p.fornecedorId !== fornecedorFiltro) return false;
      if (centroCustoFiltro !== "todos") {
        const cc = reqMap.get(p.requisicaoId)?.id;
        if (cc !== centroCustoFiltro) return false;
      }
      return true;
    });
  }, [pedidos, dataIni, dataFim, fornecedorFiltro, centroCustoFiltro, reqMap]);

  // O item da ordem guarda o id do item da requisição; o cadastro (código, tipo) vem do material ligado a ele.
  const materialPorItem = useMemo(() => {
    const porId = new Map(materiais.map(m => [m.id, m] as const));
    const m = new Map<string, (typeof materiais)[number]>();
    requisicoes.forEach(r => (r.itens || []).forEach(i => {
      const mat = porId.get(i.materialId);
      if (mat) m.set(i.id, mat);
    }));
    materiais.forEach(mat => m.set(mat.id, mat));
    return m;
  }, [requisicoes, materiais]);
  const materialDoItem = (itemId: string) => materialPorItem.get(itemId);

  // Código completo (grupo.subgrupo.classe.código) e classificação de cada material.
  const classificacao = useMemo(() => {
    const m = new Map<string, { codigo: string; grupoId: string; grupo: string; subgrupoId: string; subgrupo: string }>();
    materiais.forEach(mat => {
      const classe = classes.find(c => c.id === mat.categoriaId);
      const sub = subGrupos.find(s => s.id === classe?.subGrupoId);
      const grupo = grupos.find(g => g.id === sub?.grupoId);
      m.set(mat.id, {
        codigo: codigoCompletoProduto(mat.codigo, mat.categoriaId ? getCodigoCompleto(mat.categoriaId) : ""),
        grupoId: grupo?.id || "", grupo: grupo ? `${grupo.codigo} - ${grupo.nome}` : "",
        subgrupoId: sub?.id || "", subgrupo: sub ? `${grupo ? grupo.codigo + "." : ""}${sub.codigo} - ${sub.nome}` : "",
      });
    });
    return m;
  }, [materiais, grupos, subGrupos, classes]);

  const itemPassa = (itemId: string) => {
    const mat = materialDoItem(itemId);
    if (tipoFiltro !== "todos" && (mat?.tipo === "Serviço" ? "Serviço" : "Material") !== tipoFiltro) return false;
    const c = mat ? classificacao.get(mat.id) : undefined;
    if (grupoFiltro !== "todos" && c?.grupoId !== grupoFiltro) return false;
    if (subgrupoFiltro !== "todos" && c?.subgrupoId !== subgrupoFiltro) return false;
    return true;
  };

  const opcoesGrupo = useMemo(() => [
    { id: "todos", descricao: "Todos" },
    ...[...grupos].sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }))
      .map(g => ({ id: g.id, descricao: `${g.codigo} - ${g.nome}` })),
  ], [grupos]);
  const opcoesSubgrupo = useMemo(() => {
    const codGrupo = new Map(grupos.map(g => [g.id, g.codigo] as const));
    return [
      { id: "todos", descricao: "Todos" },
      ...subGrupos.filter(s => grupoFiltro === "todos" || s.grupoId === grupoFiltro)
        .map(s => ({ id: s.id, descricao: `${codGrupo.get(s.grupoId) ?? ""}.${s.codigo} - ${s.nome}` }))
        .sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR", { numeric: true })),
    ];
  }, [grupos, subGrupos, grupoFiltro]);

  const tipoDoItem = (itemId: string): "Material" | "Serviço" =>
    materialDoItem(itemId)?.tipo === "Serviço" ? "Serviço" : "Material";

  // ===== Relatório 1: Itens mais comprados =====
  const itensMaisComprados = useMemo(() => {
    const agg: Record<string, { codigo: string; descricao: string; unidade: string; tipo: string; quantidade: number; valor: number; pedidos: Set<string> }> = {};
    pedidosFiltrados.forEach(p => {
      p.itens.forEach(it => {
        if (!itemPassa(it.itemId)) return;
        const tipo = tipoDoItem(it.itemId);
        const mat = materialDoItem(it.itemId);
        const key = mat?.id || it.itemId || it.descricao;
        if (!agg[key]) agg[key] = {
          codigo: (mat && classificacao.get(mat.id)?.codigo) || "-",
          descricao: mat?.descricao || it.descricao || "Item",
          unidade: it.unidadeMedida || mat?.unidadeMedida || "-",
          tipo, quantidade: 0, valor: 0, pedidos: new Set(),
        };
        agg[key].quantidade += Number(it.quantidade) || 0;
        agg[key].valor += Number(it.valorTotal) || 0;
        agg[key].pedidos.add(p.id);
      });
    });
    return Object.values(agg).map(x => ({ ...x, pedidos: x.pedidos.size })).sort((a, b) => b.valor - a.valor);
  }, [pedidosFiltrados, materialPorItem, classificacao, tipoFiltro, grupoFiltro, subgrupoFiltro]);

  // ===== Ranking de itens (mesmo item reunido pela descrição) =====
  const linhasItens = useMemo(() => {
    const linhas: LinhaItemCompra[] = [];
    pedidosFiltrados.forEach(p => {
      p.itens.forEach(it => {
        if (!itemPassa(it.itemId)) return;
        const tipo = tipoDoItem(it.itemId);
        const mat = materialDoItem(it.itemId);
        linhas.push({
          pedidoId: p.id,
          codigo: (mat && classificacao.get(mat.id)?.codigo) || "-",
          descricao: mat?.descricao || it.descricao || "Item",
          unidade: it.unidadeMedida || mat?.unidadeMedida || "-",
          tipo,
          chave: mat?.id,
          grupo: (mat && classificacao.get(mat.id)?.grupo) || undefined,
          subgrupo: (mat && classificacao.get(mat.id)?.subgrupo) || undefined,
          quantidade: Number(it.quantidade) || 0,
          valor: Number(it.valorTotal) || 0,
        });
      });
    });
    return linhas;
  }, [pedidosFiltrados, materialPorItem, classificacao, tipoFiltro, grupoFiltro, subgrupoFiltro]);
  const ranking = useMemo(() => rankingItens(linhasItens, criterio), [linhasItens, criterio]);
  const porGrupo = useMemo(() => totaisPorGrupo(linhasItens), [linhasItens]);
  // Grupo e subgrupos em uma lista só, na ordem em que aparecem na tela.
  const linhasGrupo = useMemo(() => porGrupo.flatMap(g => [
    { ...g, nivel: "grupo" as const },
    ...g.subgrupos.map(s => ({ ...s, nivel: "subgrupo" as const })),
  ]), [porGrupo]);
  const rotuloItem = (x: { codigo: string; descricao: string } | null) =>
    !x ? "-" : x.codigo && x.codigo !== "-" ? `${x.codigo} - ${x.descricao}` : x.descricao;

  const rotuloCriterio = { valor: "valor comprado", quantidade: "quantidade comprada", pedidos: "número de pedidos" }[criterio];

  // ===== Relatório 2/3: Fornecedores =====
  const fornecedoresRanking = useMemo(() => {
    const agg: Record<string, { nome: string; pedidos: number; itens: number; quantidade: number; valor: number }> = {};
    pedidosFiltrados.forEach(p => {
      const key = p.fornecedorId || p.fornecedorNome;
      if (!agg[key]) agg[key] = { nome: p.fornecedorNome || "Não informado", pedidos: 0, itens: 0, quantidade: 0, valor: 0 };
      agg[key].pedidos += 1;
      p.itens.forEach(it => {
        if (!itemPassa(it.itemId)) return;
        agg[key].itens += 1;
        agg[key].quantidade += Number(it.quantidade) || 0;
        agg[key].valor += Number(it.valorTotal) || 0;
      });
    });
    return Object.values(agg).sort((a, b) => b.valor - a.valor);
  }, [pedidosFiltrados, tipoFiltro, materialPorItem, classificacao, grupoFiltro, subgrupoFiltro]);

  // ===== Relatório 4: Por centro de custo / cliente =====
  const porCentroCusto = useMemo(() => {
    const agg: Record<string, { nome: string; pedidos: number; itens: number; valor: number }> = {};
    pedidosFiltrados.forEach(p => {
      const cc = reqMap.get(p.requisicaoId)?.nome || "Não informado";
      if (!agg[cc]) agg[cc] = { nome: cc, pedidos: 0, itens: 0, valor: 0 };
      agg[cc].pedidos += 1;
      p.itens.forEach(it => {
        if (!itemPassa(it.itemId)) return;
        agg[cc].itens += 1;
        agg[cc].valor += Number(it.valorTotal) || 0;
      });
    });
    return Object.values(agg).sort((a, b) => b.valor - a.valor);
  }, [pedidosFiltrados, reqMap, tipoFiltro, materialPorItem, classificacao, grupoFiltro, subgrupoFiltro]);

  const filtrosLabel = useMemo(() => {
    const parts: string[] = [];
    if (dataIni || dataFim) parts.push(`Período: ${exibirData(dataIni, "—")} a ${exibirData(dataFim, "—")}`);
    if (fornecedorFiltro !== "todos") parts.push(`Fornecedor: ${fornecedorOptions.find(f => f.id === fornecedorFiltro)?.nome}`);
    if (centroCustoFiltro !== "todos") parts.push(`Centro: ${centroCustoOptions.find(c => c.id === centroCustoFiltro)?.nome}`);
    if (tipoFiltro !== "todos") parts.push(`Tipo: ${tipoFiltro}`);
    if (grupoFiltro !== "todos") parts.push(`Grupo: ${opcoesGrupo.find(g => g.id === grupoFiltro)?.descricao}`);
    if (subgrupoFiltro !== "todos") parts.push(`Subgrupo: ${opcoesSubgrupo.find(g => g.id === subgrupoFiltro)?.descricao}`);
    return parts.join(" • ");
  }, [dataIni, dataFim, fornecedorFiltro, centroCustoFiltro, tipoFiltro, grupoFiltro, subgrupoFiltro, opcoesGrupo, opcoesSubgrupo, fornecedorOptions, centroCustoOptions]);

  const buildReport = (kind: string): FinReport => {
    const sub = empresa?.nomeFantasia || empresa?.razaoSocial || "SGM Lasant";
    if (kind === "itens") {
      const totalQtd = itensMaisComprados.reduce((s, x) => s + x.quantidade, 0);
      const totalVal = itensMaisComprados.reduce((s, x) => s + x.valor, 0);
      return {
        titulo: "Itens Mais Comprados",
        subtitulo: sub, filtros: filtrosLabel,
        colunas: ["Código", "Descrição", "Tipo", "Un.", "Pedidos", "Qtd. Total", "Valor Total"],
        linhas: itensMaisComprados.map(x => [x.codigo, x.descricao, x.tipo, x.unidade, x.pedidos, fmtNum(x.quantidade), fmtMoney(x.valor)]),
        totais: [{ label: "Qtd. total", valor: fmtNum(totalQtd) }, { label: "Valor total", valor: fmtMoney(totalVal) }],
      };
    }
    if (kind === "ranking") {
      const totalVal = ranking.reduce((s, x) => s + x.valor, 0);
      return {
        titulo: "Ranking de Itens Comprados",
        subtitulo: sub, filtros: [filtrosLabel, `Classificado por ${rotuloCriterio}`].filter(Boolean).join(" • "),
        colunas: ["Posição", "Código", "Descrição", "Tipo", "Un.", "Pedidos", "Qtd. Total", "Valor Total", "% Total"],
        linhas: ranking.map(x => [`${x.posicao}º`, x.codigo, x.descricao, x.tipo, x.unidade, x.pedidos, fmtNum(x.quantidade), fmtMoney(x.valor), `${x.percentual.toFixed(1)}%`]),
        totais: [{ label: "Itens", valor: String(ranking.length) }, { label: "Valor total", valor: fmtMoney(totalVal) }],
      };
    }
    if (kind === "grupos") {
      const totalVal = porGrupo.reduce((s, x) => s + x.valor, 0);
      return {
        titulo: "Compras por Grupo e Subgrupo",
        subtitulo: sub, filtros: filtrosLabel,
        colunas: ["Grupo / Subgrupo", "Item mais comprado", "Valor do item", "Itens", "Pedidos", "Valor Total", "% Total"],
        linhas: linhasGrupo.map(x => [
          x.nivel === "grupo" ? x.nome.toUpperCase() : `   ${x.nome}`,
          rotuloItem(x.maisComprado), fmtMoney(x.maisComprado?.valor || 0),
          x.itens, x.pedidos, fmtMoney(x.valor), `${x.percentual.toFixed(1)}%`,
        ]),
        totais: [{ label: "Grupos", valor: String(porGrupo.length) }, { label: "Valor total", valor: fmtMoney(totalVal) }],
      };
    }
    if (kind === "fornecedores") {
      const totalVal = fornecedoresRanking.reduce((s, x) => s + x.valor, 0);
      return {
        titulo: "Ranking de Fornecedores",
        subtitulo: sub, filtros: filtrosLabel,
        colunas: ["Fornecedor", "Pedidos", "Itens", "Qtd.", "Valor Total", "% Total"],
        linhas: fornecedoresRanking.map(x => [
          x.nome, x.pedidos, x.itens, fmtNum(x.quantidade), fmtMoney(x.valor),
          totalVal ? `${((x.valor / totalVal) * 100).toFixed(1)}%` : "0%",
        ]),
        totais: [{ label: "Valor total", valor: fmtMoney(totalVal) }],
      };
    }
    // centro custo
    const totalVal = porCentroCusto.reduce((s, x) => s + x.valor, 0);
    return {
      titulo: "Compras por Centro de Custo",
      subtitulo: sub, filtros: filtrosLabel,
      colunas: ["Centro de Custo / Cliente", "Pedidos", "Itens", "Valor Total", "% Total"],
      linhas: porCentroCusto.map(x => [
        x.nome, x.pedidos, x.itens, fmtMoney(x.valor),
        totalVal ? `${((x.valor / totalVal) * 100).toFixed(1)}%` : "0%",
      ]),
      totais: [{ label: "Valor total", valor: fmtMoney(totalVal) }],
    };
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Relatórios de Compras</DialogTitle>
          <DialogDescription>
            Análises consolidadas a partir dos Ordens de Compra emitidos.
          </DialogDescription>
        </DialogHeader>

        {/* Filtros */}
        <Card>
          <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs">Data inicial</Label>
              <Input type="date" value={dataIni} onChange={e => setDataIni(e.target.value)} className="h-9" />
            </div>
            <div>
              <Label className="text-xs">Data final</Label>
              <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="h-9" />
            </div>
            <div>
              <Label className="text-xs">Fornecedor</Label>
              <Select value={fornecedorFiltro} onValueChange={setFornecedorFiltro}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {fornecedorOptions.map(f => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Centro de Custo</Label>
              <Select value={centroCustoFiltro} onValueChange={setCentroCustoFiltro}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {centroCustoOptions.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Tipo</Label>
              <Select value={tipoFiltro} onValueChange={(v) => setTipoFiltro(v as any)}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="Material">Materiais</SelectItem>
                  <SelectItem value="Serviço">Serviços</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Grupo</Label>
              <BuscaSelect label="Grupo" value={grupoFiltro} options={opcoesGrupo} className="min-h-9 h-9"
                placeholderBusca="Digite o código ou o nome do grupo..."
                onValueChange={v => { setGrupoFiltro(v || "todos"); setSubgrupoFiltro("todos"); }} />
            </div>
            <div>
              <Label className="text-xs">Subgrupo</Label>
              <BuscaSelect label="Subgrupo" value={subgrupoFiltro} options={opcoesSubgrupo} className="min-h-9 h-9"
                placeholderBusca="Digite o código ou o nome do subgrupo..."
                onValueChange={v => setSubgrupoFiltro(v || "todos")} />
            </div>
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="itens">Itens Mais Comprados</TabsTrigger>
            <TabsTrigger value="fornecedores">Maiores Fornecedores</TabsTrigger>
            <TabsTrigger value="centro">Por Centro de Custo</TabsTrigger>
            <TabsTrigger value="ranking">Ranking</TabsTrigger>
            <TabsTrigger value="grupos">Por Grupo e Subgrupo</TabsTrigger>
          </TabsList>

          <TabsContent value="grupos" className="space-y-3">
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => gerarPdfFinanceiro(buildReport("grupos"))}>
                <FileText className="h-4 w-4 mr-1" /> PDF
              </Button>
              <Button size="sm" variant="outline" onClick={() => gerarExcelFinanceiro(buildReport("grupos"))}>
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
              </Button>
            </div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Grupo / Subgrupo</TableHead>
                  <TableHead>Item mais comprado</TableHead>
                  <TableHead className="text-right">Itens</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">% Total</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {linhasGrupo.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Sem dados</TableCell></TableRow>
                  )}
                  {paginate(linhasGrupo, pagina, POR_PAGINA).paginated.map((x, i) => (
                    <TableRow key={i} className={x.nivel === "grupo" ? "bg-muted/60 font-semibold" : ""}>
                      <TableCell className={x.nivel === "grupo" ? "" : "pl-8"}>{x.nome}</TableCell>
                      <TableCell>
                        <div className="font-normal">{rotuloItem(x.maisComprado)}</div>
                        {x.maisComprado && <div className="text-xs font-normal text-muted-foreground">{fmtMoney(x.maisComprado.valor)}</div>}
                      </TableCell>
                      <TableCell className="text-right">{x.itens}</TableCell>
                      <TableCell className="text-right">{x.pedidos}</TableCell>
                      <TableCell className="text-right">{fmtMoney(x.valor)}</TableCell>
                      <TableCell className="text-right">{x.percentual.toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
            <PaginationControls currentPage={pagina} totalItems={linhasGrupo.length} onPageChange={setPagina} pageSize={POR_PAGINA} />
          </TabsContent>

          <TabsContent value="ranking" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <Label className="text-xs">Classificar por</Label>
                <Select value={criterio} onValueChange={(v) => setCriterio(v as CriterioRanking)}>
                  <SelectTrigger className="h-9 w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="valor">Valor comprado</SelectItem>
                    <SelectItem value="quantidade">Quantidade comprada</SelectItem>
                    <SelectItem value="pedidos">Número de pedidos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => gerarPdfFinanceiro(buildReport("ranking"))}>
                  <FileText className="h-4 w-4 mr-1" /> PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => gerarExcelFinanceiro(buildReport("ranking"))}>
                  <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
                </Button>
              </div>
            </div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="w-20">Posição</TableHead>
                  <TableHead>Código</TableHead><TableHead>Descrição</TableHead>
                  <TableHead>Tipo</TableHead><TableHead>Un.</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">% Total</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {ranking.length === 0 && (
                    <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-6">Sem dados</TableCell></TableRow>
                  )}
                  {paginate(ranking, pagina, POR_PAGINA).paginated.map((x) => (
                    <TableRow key={x.posicao}>
                      <TableCell>
                        <span className={`inline-flex h-7 min-w-9 items-center justify-center rounded-full px-2 text-xs font-bold ${x.posicao <= 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                          {x.posicao}º
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{x.codigo}</TableCell>
                      <TableCell>{x.descricao}</TableCell>
                      <TableCell>{x.tipo}</TableCell>
                      <TableCell>{x.unidade}</TableCell>
                      <TableCell className={`text-right ${criterio === "pedidos" ? "font-semibold" : ""}`}>{x.pedidos}</TableCell>
                      <TableCell className={`text-right ${criterio === "quantidade" ? "font-semibold" : ""}`}>{fmtNum(x.quantidade)}</TableCell>
                      <TableCell className={`text-right ${criterio === "valor" ? "font-semibold" : ""}`}>{fmtMoney(x.valor)}</TableCell>
                      <TableCell className="text-right">{x.percentual.toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
            <PaginationControls currentPage={pagina} totalItems={ranking.length} onPageChange={setPagina} pageSize={POR_PAGINA} />
          </TabsContent>

          <TabsContent value="itens" className="space-y-3">
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => gerarPdfFinanceiro(buildReport("itens"))}>
                <FileText className="h-4 w-4 mr-1" /> PDF
              </Button>
              <Button size="sm" variant="outline" onClick={() => gerarExcelFinanceiro(buildReport("itens"))}>
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
              </Button>
            </div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Código</TableHead><TableHead>Descrição</TableHead>
                  <TableHead>Tipo</TableHead><TableHead>Un.</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {itensMaisComprados.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">Sem dados</TableCell></TableRow>
                  )}
                  {paginate(itensMaisComprados, pagina, POR_PAGINA).paginated.map((x, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{x.codigo}</TableCell>
                      <TableCell>{x.descricao}</TableCell>
                      <TableCell>{x.tipo}</TableCell>
                      <TableCell>{x.unidade}</TableCell>
                      <TableCell className="text-right">{x.pedidos}</TableCell>
                      <TableCell className="text-right">{fmtNum(x.quantidade)}</TableCell>
                      <TableCell className="text-right font-semibold">{fmtMoney(x.valor)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
            <PaginationControls currentPage={pagina} totalItems={itensMaisComprados.length} onPageChange={setPagina} pageSize={POR_PAGINA} />
          </TabsContent>

          <TabsContent value="fornecedores" className="space-y-3">
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => gerarPdfFinanceiro(buildReport("fornecedores"))}>
                <FileText className="h-4 w-4 mr-1" /> PDF
              </Button>
              <Button size="sm" variant="outline" onClick={() => gerarExcelFinanceiro(buildReport("fornecedores"))}>
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
              </Button>
            </div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Itens</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">% Total</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {fornecedoresRanking.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Sem dados</TableCell></TableRow>
                  )}
                  {(() => {
                    const tot = fornecedoresRanking.reduce((s, x) => s + x.valor, 0);
                    return paginate(fornecedoresRanking, pagina, POR_PAGINA).paginated.map((x, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{x.nome}</TableCell>
                        <TableCell className="text-right">{x.pedidos}</TableCell>
                        <TableCell className="text-right">{x.itens}</TableCell>
                        <TableCell className="text-right">{fmtNum(x.quantidade)}</TableCell>
                        <TableCell className="text-right font-semibold">{fmtMoney(x.valor)}</TableCell>
                        <TableCell className="text-right">{tot ? ((x.valor / tot) * 100).toFixed(1) + "%" : "-"}</TableCell>
                      </TableRow>
                    ));
                  })()}
                </TableBody>
              </Table>
            </CardContent></Card>
            <PaginationControls currentPage={pagina} totalItems={fornecedoresRanking.length} onPageChange={setPagina} pageSize={POR_PAGINA} />
          </TabsContent>

          <TabsContent value="centro" className="space-y-3">
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => gerarPdfFinanceiro(buildReport("centro"))}>
                <FileText className="h-4 w-4 mr-1" /> PDF
              </Button>
              <Button size="sm" variant="outline" onClick={() => gerarExcelFinanceiro(buildReport("centro"))}>
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
              </Button>
            </div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Centro de Custo / Cliente</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Itens</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">% Total</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {porCentroCusto.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Sem dados</TableCell></TableRow>
                  )}
                  {(() => {
                    const tot = porCentroCusto.reduce((s, x) => s + x.valor, 0);
                    return paginate(porCentroCusto, pagina, POR_PAGINA).paginated.map((x, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{x.nome}</TableCell>
                        <TableCell className="text-right">{x.pedidos}</TableCell>
                        <TableCell className="text-right">{x.itens}</TableCell>
                        <TableCell className="text-right font-semibold">{fmtMoney(x.valor)}</TableCell>
                        <TableCell className="text-right">{tot ? ((x.valor / tot) * 100).toFixed(1) + "%" : "-"}</TableCell>
                      </TableRow>
                    ));
                  })()}
                </TableBody>
              </Table>
            </CardContent></Card>
            <PaginationControls currentPage={pagina} totalItems={porCentroCusto.length} onPageChange={setPagina} pageSize={POR_PAGINA} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
