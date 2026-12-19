import { useState, useMemo } from "react";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { Link, useNavigate } from "@/lib/router-compat";
import { ClipboardCheck, Search, X, SlidersHorizontal, Check, ChevronsUpDown, ArrowUp, ArrowDown, FilePenLine } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cpfDocumentacao, iniciouDocumentacaoCandidato } from "@/lib/inicioDocumentacaoCandidato";
import { candidatosComDocumentosAprovados, type DocumentoPortalResumo } from "@/lib/documentosAprovadosCandidato";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProcessoSeletivo } from "@/contexts/ProcessoSeletivoContext";
import { ROTULOS_STATUS_PROCESSO, statusProcessoSeletivo } from "@/lib/statusProcessoSeletivo";
import { useRequisicoes } from "@/contexts/RequisicaoContext";
import ProcessoSeletivoKPIs from "@/components/ProcessoSeletivoKPIs";

export function formatNumeroPS(p: { numero?: number; dataCriacao?: string }) {
  const ano = (p.dataCriacao || "").split("/")[2] || String(new Date().getFullYear());
  return `${String(p.numero ?? 0).padStart(2, "0")}-${ano}`;
}

function FiltroCombobox({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
  searchPlaceholder: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-9 w-full justify-between font-normal"
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {value || placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList className="max-h-64">
            <CommandEmpty>Nenhum resultado.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="__todos__"
                onSelect={() => { onChange(""); setOpen(false); }}
              >
                <Check className={cn("mr-2 h-4 w-4", !value ? "opacity-100" : "opacity-0")} />
                Todos
              </CommandItem>
              {options.map((o) => (
                <CommandItem key={o} value={o} onSelect={() => { onChange(o); setOpen(false); }}>
                  <Check className={cn("mr-2 h-4 w-4", value === o ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{o}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}


const ProcessosSeletivos = () => {
  const navigate = useNavigate();
  const { processos } = useProcessoSeletivo();
  const { requisicoes } = useRequisicoes();
  const [search, setSearch] = useState("");
  const [cliente, setCliente] = useState("");
  const [cargo, setCargo] = useState("");
  const [status, setStatus] = useState("");
  const [documentos, setDocumentos] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<"numero" | "dataCriacao" | "cargo" | "unidade" | "status" | "candidatos">("dataCriacao");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");


  // Situação dos documentos enviados pelo portal: só metadados, com a sessão e as políticas existentes.
  const { data: documentosPortal = [] } = useQuery({
    queryKey: ["documentos-aprovados-processos"],
    queryFn: async () => {
      const linhas: DocumentoPortalResumo[] = [];
      for (let inicio = 0; ; inicio += 1000) {
        const { data, error } = await supabase
          .from("portal_documentos_candidato")
          .select("cpf,status,processo_seletivo_id")
          .order("id")
          .range(inicio, inicio + 999);
        if (error) throw error;
        linhas.push(...(data || []));
        if (!data || data.length < 1000) return linhas;
      }
    },
    staleTime: 0,
    refetchInterval: 30_000,
  });

  const processosComReq = useMemo(() =>
    processos.map((p) => ({
      ...p,
      requisicao: requisicoes.find((r) => r.id === p.requisicaoId),
      candidatosDocsAprovados: candidatosComDocumentosAprovados(p.id, p.candidatos, documentosPortal),
    })),
    [processos, requisicoes, documentosPortal]
  );

  const clientesUnicos = useMemo(
    () =>
      Array.from(
        new Set(processosComReq.map((p) => p.requisicao?.unidade).filter(Boolean))
      ).sort((a, b) => (a as string).localeCompare(b as string)),
    [processosComReq]
  );

  const cargosUnicos = useMemo(
    () =>
      Array.from(
        new Set(processosComReq.map((p) => p.requisicao?.cargoNome).filter(Boolean))
      ).sort((a, b) => (a as string).localeCompare(b as string)),
    [processosComReq]
  );

  const getProcessoStatus = (p: typeof processosComReq[0]) =>
    statusProcessoSeletivo(p.candidatos, p.requisicao?.status);

  const parseData = (s: string) => {
    const [d, m, y] = (s || "").split("/");
    return new Date(Number(y), Number(m) - 1, Number(d)).getTime() || 0;
  };

  const parseInputDate = (s: string) => {
    if (!s) return 0;
    const [y, m, d] = s.split("-");
    return new Date(Number(y), Number(m) - 1, Number(d)).getTime();
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const inicio = parseInputDate(dataInicio);
    const fim = parseInputDate(dataFim);
    const fimAjustado = fim ? fim + 24 * 60 * 60 * 1000 - 1 : 0;

    const base = processosComReq.filter((p) => {
      const dataProc = parseData(p.dataCriacao);
      const matchSearch =
        !term ||
        (p.requisicao?.cargoNome || "").toLowerCase().includes(term) ||
        (p.requisicao?.unidade || "").toLowerCase().includes(term) ||
        p.dataCriacao.toLowerCase().includes(term) ||
        formatNumeroPS(p).toLowerCase().includes(term) ||
        p.candidatos.some((c) => c.nome.toLowerCase().includes(term));
      const matchCliente = !cliente || p.requisicao?.unidade === cliente;
      const matchCargo = !cargo || p.requisicao?.cargoNome === cargo;
      const matchStatus = !status || getProcessoStatus(p) === status;
      const matchDocumentos =
        !documentos ||
        (documentos === "aprovados") === (p.candidatosDocsAprovados.length > 0);
      const matchPeriodo =
        (!inicio || dataProc >= inicio) &&
        (!fimAjustado || dataProc <= fimAjustado);
      return matchSearch && matchCliente && matchCargo && matchStatus && matchDocumentos && matchPeriodo;
    });

    return [...base].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      switch (sortField) {
        case "numero": {
          const na = a.numero ?? 0;
          const nb = b.numero ?? 0;
          return (na - nb) * dir;
        }
        case "cargo":
          return ((a.requisicao?.cargoNome || "").localeCompare(b.requisicao?.cargoNome || "")) * dir;
        case "unidade":
          return ((a.requisicao?.unidade || "").localeCompare(b.requisicao?.unidade || "")) * dir;
        case "status":
          return (getProcessoStatus(a).localeCompare(getProcessoStatus(b))) * dir;
        case "candidatos":
          return (a.candidatos.length - b.candidatos.length) * dir;
        case "dataCriacao":
        default:
          return (parseData(a.dataCriacao) - parseData(b.dataCriacao)) * dir;
      }
    });
  }, [processosComReq, search, cliente, cargo, status, documentos, dataInicio, dataFim, sortField, sortDir]);

  const processosPagina = paginate(filtered, page, pageSize).paginated;
  const cpfsPagina = [...new Set(processosPagina.flatMap(p => p.candidatos.map(c => cpfDocumentacao(c.cpf))).filter(Boolean))].sort();
  const { data: cpfsComAtividade = new Set<string>() } = useQuery({
    queryKey: ["inicio-documentacao-processos", cpfsPagina],
    enabled: cpfsPagina.length > 0,
    queryFn: async () => {
      // Somente metadados dos candidatos visíveis, com a sessão e as políticas existentes.
      const resultados = await Promise.all([
        supabase.from("portal_ficha_admissao").select("cpf").in("cpf", cpfsPagina),
        supabase.from("portal_documentos_candidato").select("cpf").in("cpf", cpfsPagina),
        supabase.from("portal_termos_assinados").select("cpf").in("cpf", cpfsPagina),
      ]);
      for (const resultado of resultados) if (resultado.error) throw resultado.error;
      return new Set(resultados.flatMap(r => (r.data || []).map(row => cpfDocumentacao(row.cpf))));
    },
    staleTime: 0,
    refetchInterval: 30_000,
  });

  const limparFiltros = () => {
    setSearch("");
    setCliente("");
    setCargo("");
    setStatus("");
    setDocumentos("");
    setDataInicio("");
    setDataFim("");
    setPage(1);
  };

  const filtrosAtivos = search || cliente || cargo || status || documentos || dataInicio || dataFim;

  const toISO = (d: Date) => d.toISOString().slice(0, 10);
  const periodoPresets = [
    { label: "Hoje", range: () => { const h = toISO(new Date()); return [h, h] as const; } },
    { label: "7 dias", range: () => { const f = new Date(); const i = new Date(); i.setDate(i.getDate() - 6); return [toISO(i), toISO(f)] as const; } },
    { label: "30 dias", range: () => { const f = new Date(); const i = new Date(); i.setDate(i.getDate() - 29); return [toISO(i), toISO(f)] as const; } },
    { label: "Este mês", range: () => { const n = new Date(); return [toISO(new Date(n.getFullYear(), n.getMonth(), 1)), toISO(n)] as const; } },
    { label: "Este ano", range: () => { const n = new Date(); return [toISO(new Date(n.getFullYear(), 0, 1)), toISO(n)] as const; } },
  ];

  const statusLabels: Record<string, string> = ROTULOS_STATUS_PROCESSO;

  const formatBr = (s: string) => (s ? s.split("-").reverse().join("/") : "");

  const chipsAtivos = [
    search && { label: `Busca: ${search}`, clear: () => { setSearch(""); setPage(1); } },
    cliente && { label: `Unidade: ${cliente}`, clear: () => { setCliente(""); setPage(1); } },
    cargo && { label: `Cargo: ${cargo}`, clear: () => { setCargo(""); setPage(1); } },
    status && { label: `Status: ${statusLabels[status] || status}`, clear: () => { setStatus(""); setPage(1); } },
    documentos && {
      label: `Documentos: ${documentos === "aprovados" ? "Todos aprovados" : "Sem aprovação completa"}`,
      clear: () => { setDocumentos(""); setPage(1); },
    },
    (dataInicio || dataFim) && {
      label: `Período: ${formatBr(dataInicio) || "…"} → ${formatBr(dataFim) || "…"}`,
      clear: () => { setDataInicio(""); setDataFim(""); setPage(1); },
    },
  ].filter(Boolean) as { label: string; clear: () => void }[];



  return (
    <div className="bg-background">
      <div className="container max-w-full mx-auto px-4 py-8">
        <div className="mb-6 animate-fade-up">
          <div className="flex items-center gap-2 text-primary mb-1">
            <ClipboardCheck className="h-4 w-4" />
            <span className="text-xs font-medium uppercase tracking-wider">Processos Seletivos</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-foreground">Processos Seletivos</h1>
              <p className="text-sm text-muted-foreground">
                Acompanhe os processos seletivos vinculados às requisições aprovadas.
              </p>
            </div>
          </div>
        </div>

        {/* Indicadores consolidados */}
        <ProcessoSeletivoKPIs
          candidatos={filtered.flatMap((p) => {
            const processoCancelado = getProcessoStatus(p) === "cancelado";
            return p.candidatos.map((c) => ({ ...c, processoCancelado }));
          })}
          className="mb-6"
        />

        {/* Filtros */}
        <Card className="mb-6 animate-fade-up">
          <CardContent className="py-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                Filtros
                {filtrosAtivos && (
                  <Badge variant="secondary" className="ml-1">
                    {filtered.length} de {processosComReq.length}
                  </Badge>
                )}
              </div>
              {filtrosAtivos && (
                <Button variant="ghost" size="sm" onClick={limparFiltros} className="h-8 text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5 mr-1" /> Limpar filtros
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Buscar</Label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Nº, candidato, cargo, unidade..."
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    className="pl-9 pr-8 h-9"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Limpar busca"
                      onClick={() => { setSearch(""); setPage(1); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Cliente / Unidade</Label>
                <FiltroCombobox
                  value={cliente}
                  onChange={(v) => { setCliente(v); setPage(1); }}
                  options={clientesUnicos as string[]}
                  placeholder="Todos"
                  searchPlaceholder="Buscar cliente/unidade..."
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Cargo</Label>
                <FiltroCombobox
                  value={cargo}
                  onChange={(v) => { setCargo(v); setPage(1); }}
                  options={cargosUnicos as string[]}
                  placeholder="Todos"
                  searchPlaceholder="Buscar cargo..."
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Status</Label>
                <Select value={status || " "} onValueChange={(v) => { setStatus(v.trim()); setPage(1); }}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">Todos</SelectItem>
                    <SelectItem value="em_andamento">Em andamento</SelectItem>
                    <SelectItem value="liberacao">Em liberação</SelectItem>
                    <SelectItem value="concluido">Concluído</SelectItem>
                    <SelectItem value="cancelado">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Documentos</Label>
                <Select value={documentos || " "} onValueChange={(v) => { setDocumentos(v.trim()); setPage(1); }}>
                  <SelectTrigger className="h-9" aria-label="Documentos">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">Todos</SelectItem>
                    <SelectItem value="aprovados">Todos aprovados</SelectItem>
                    <SelectItem value="nao_aprovados">Sem aprovação completa</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Período de criação</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => { setDataInicio(e.target.value); setPage(1); }}
                    className="h-9 flex-1"
                  />
                  <span className="text-muted-foreground whitespace-nowrap">→</span>
                  <Input
                    type="date"
                    value={dataFim}
                    onChange={(e) => { setDataFim(e.target.value); setPage(1); }}
                    className="h-9 flex-1"
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Atalhos de período</Label>
                <div className="flex flex-wrap gap-2">
                  {periodoPresets.map((p) => (
                    <Button
                      key={p.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9"
                      onClick={() => { const [i, f] = p.range(); setDataInicio(i); setDataFim(f); setPage(1); }}
                    >
                      {p.label}
                    </Button>
                  ))}
                  {(dataInicio || dataFim) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 text-muted-foreground"
                      onClick={() => { setDataInicio(""); setDataFim(""); setPage(1); }}
                    >
                      <X className="h-3.5 w-3.5 mr-1" /> Período
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                <Label className="text-xs text-muted-foreground">Ordenação</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={sortField}
                    onValueChange={(v) => { setSortField(v as typeof sortField); setPage(1); }}
                  >
                    <SelectTrigger className="h-9 w-[220px]">
                      <SelectValue placeholder="Ordenar por" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="numero">Número PS</SelectItem>
                      <SelectItem value="dataCriacao">Data de criação</SelectItem>
                      <SelectItem value="cargo">Cargo</SelectItem>
                      <SelectItem value="unidade">Unidade</SelectItem>
                      <SelectItem value="status">Status</SelectItem>
                      <SelectItem value="candidatos">Quantidade de candidatos</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5"
                    onClick={() => { setSortDir((d) => (d === "asc" ? "desc" : "asc")); setPage(1); }}
                  >
                    {sortDir === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                    {sortDir === "asc" ? "Crescente" : "Decrescente"}
                  </Button>
                </div>
              </div>
            </div>

            {filtrosAtivos && (
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
                {chipsAtivos.map((c) => (
                  <Badge key={c.label} variant="secondary" className="gap-1 font-normal">
                    {c.label}
                    <button type="button" onClick={c.clear} aria-label={`Remover ${c.label}`}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>


        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-muted-foreground">
              {processosComReq.length === 0 ? "Nenhum processo seletivo iniciado ainda." : "Nenhum resultado encontrado."}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {processosPagina.map((p, idx) => {
              const candidatosIniciaram = p.candidatos.filter(c => iniciouDocumentacaoCandidato(c, cpfsComAtividade));
              const descricaoInicio = `Documentação iniciada: ${candidatosIniciaram.map(c => c.nome).join(", ")}`;
              const total = p.candidatos.length;
              const contratados = p.candidatos.filter((c) => c.etapaAtual === "contratacao").length;
              const reprovados = p.candidatos.filter(
                (c) =>
                  c.statusPsicologico === "reprovado" ||
                  c.statusTecnico === "reprovado" ||
                  c.statusLiberacao === "reprovado"
              ).length;
              const st = getProcessoStatus(p);
              const stLabel = ROTULOS_STATUS_PROCESSO[st];
              const stClass =
                st === "concluido"
                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                  : st === "liberacao"
                  ? "bg-blue-100 text-blue-800 border-blue-200"
                  : st === "cancelado"
                  ? "bg-gray-200 text-gray-700 border-gray-300"
                  : "bg-amber-100 text-amber-800 border-amber-200";
              return (
                <Card
                  key={p.id}
                  className={`cursor-pointer hover:shadow-md transition-shadow ${idx % 2 === 1 ? "bg-gray-200/60 hover:bg-gray-200/80" : "bg-white hover:bg-gray-100/60"}`}
                  onClick={() => navigate(`/processo-seletivo/${p.requisicaoId}`)}
                >
                  <CardContent className="py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-medium text-sm flex items-center gap-2">
                        <Badge variant="outline" className="font-mono text-[11px] border-primary/30 text-primary">
                          PS {formatNumeroPS(p)}
                        </Badge>
                        {p.requisicao && (
                          <Link
                            to={`/requisicao-pessoal?busca=${encodeURIComponent(`RP-${p.requisicao.numero}`)}`}
                            onClick={(event) => event.stopPropagation()}
                            title="Abrir a requisição de pessoal vinculada"
                            className="shrink-0 rounded border border-primary/30 px-2 py-0.5 font-mono text-[11px] text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            RP {p.requisicao.numero}
                          </Link>
                        )}
                        {p.requisicao?.cargoNome || "Cargo"} — {p.requisicao?.unidade || "Unidade"}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Criado em {p.dataCriacao} · {total} candidato{total !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {candidatosIniciaram.length > 0 && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label={descricaoInicio}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                                onClick={event => event.stopPropagation()}
                              >
                                <FilePenLine className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="font-medium">Preenchimento / envio da documentação iniciado</p>
                              <p>{candidatosIniciaram.map(c => c.nome).join(", ")}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      {p.candidatosDocsAprovados.length > 0 && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Todos os documentos aprovados: ${p.candidatosDocsAprovados.map(c => c.nome).join(", ")}`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[3px] border-gray-400 bg-gray-100 text-green-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                                onClick={event => event.stopPropagation()}
                              >
                                <Check className="h-5 w-5" strokeWidth={4} aria-hidden="true" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="font-medium">Todos os documentos aprovados</p>
                              <p>{p.candidatosDocsAprovados.map(c => c.nome).join(", ")}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      <Badge variant="outline" className={stClass}>{stLabel}</Badge>
                      {reprovados > 0 && (
                        <Badge variant="outline" className="bg-rose-100 text-rose-800 border-rose-200">
                          {reprovados} reprovado{reprovados !== 1 ? "s" : ""}
                        </Badge>
                      )}
                      {contratados > 0 && (
                        <Badge variant="outline" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                          {contratados} liberado{contratados !== 1 ? "s" : ""}
                        </Badge>
                      )}
                      <Button variant="ghost" size="sm">Abrir →</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
        <PaginationControls currentPage={page} totalItems={filtered.length} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
      </div>
    </div>
  );
};

export default ProcessosSeletivos;
