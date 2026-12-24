import { podeReverterCancelarRP } from "@/lib/cargosReversaoRP";
import BuscaSelect from "@/components/BuscaSelect";
import { filtrarRequisicoesPessoal } from "@/lib/buscaRequisicaoPessoal";
import { podeEditarRequisicaoPessoal } from "@/lib/edicaoRequisicaoPessoal";
import { Undo2, Ban, Eye } from "lucide-react";
import { useState, useMemo, useEffect, ReactNode } from "react";
import { useColumnOrder } from "@/hooks/useColumnOrder";
import { SortableHeaderRow, SortableTableHead } from "@/components/SortableTableHead";
import { useRequisicoes, Requisicao, StatusHistorico } from "@/contexts/RequisicaoContext";
import { usePermissao } from "@/hooks/usePermissao";
import { useClientes } from "@/contexts/ClientesContext";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import { useCargos } from "@/contexts/CargosContext";
import { cargosDisponiveis } from "@/lib/cargosDisponiveis";
import { useAuth } from "@/contexts/AuthContext";
import { useProcessoSeletivo } from "@/contexts/ProcessoSeletivoContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileDown, ClipboardCheck, Search, Pencil, History, MoreVertical, CheckCircle2, XCircle, Clock } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { gerarPdfRequisicao } from "@/lib/gerarPdfRequisicao";
import { enviarWhatsApp } from "@/lib/whatsapp";
import { useLocation, useNavigate } from "@/lib/router-compat";
import { toast } from "sonner";
import RequisicaoTicket from "@/components/RequisicaoTicket";
import RequisicaoHistoricoTimeline from "@/components/RequisicaoHistoricoTimeline";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { mesmaUnidade, opcoesUnidades } from "@/lib/unidadeRequisicao";

const statusColors: Record<Requisicao["status"], string> = {
  Pendente: "bg-amber-100 text-amber-800 border-amber-200",
  "Em Análise": "bg-blue-100 text-blue-800 border-blue-200",
  Aprovada: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Reprovada: "bg-red-100 text-red-800 border-red-200",
  Suspensa: "bg-orange-100 text-orange-800 border-orange-200",
  "Concluída": "bg-purple-100 text-purple-800 border-purple-200",
  Cancelada: "bg-gray-200 text-gray-700 border-gray-300",
};

const statusOptions: Requisicao["status"][] = ["Pendente", "Em Análise", "Aprovada", "Reprovada", "Suspensa", "Concluída", "Cancelada"];

const RequisicaoGrid = () => {
  const { requisicoes, updateStatus, updateRequisicao } = useRequisicoes();
  const { clientes: todosClientes } = useClientes();
  const clientes = todosClientes.filter((c) => c.ativo !== false);
  const { cargos } = useCargos();
  const { usuarioLogado } = useAuth();
  const { empresa } = useEmpresa();
  const navigate = useNavigate();
  const { processos } = useProcessoSeletivo();
  const { tem, editaRpQualquerStatus } = usePermissao();
  const podeStatusRP = (s: Requisicao["status"]) => {
    const map: Record<Requisicao["status"], string> = {
      "Pendente": "requisicao_colaboradores.status.pendente",
      "Em Análise": "requisicao_colaboradores.status.em_analise",
      "Aprovada": "requisicao_colaboradores.status.aprovada",
      "Reprovada": "requisicao_colaboradores.status.reprovada",
      "Suspensa": "requisicao_colaboradores.status.suspensa",
      "Concluída": "requisicao_colaboradores.status.concluida",
      "Cancelada": "",
    };
    return tem(map[s] || "");
  };
  const cargoUsuario = cargos.find((c) => c.id === usuarioLogado?.cargoId)?.nome;
  const podeReverterCancelar = podeReverterCancelarRP(cargoUsuario);
  const [acaoEspecial, setAcaoEspecial] = useState<{ req: Requisicao; tipo: "reverter" | "cancelar" } | null>(null);
  const [justificativaEspecial, setJustificativaEspecial] = useState("");
  const { search: locationSearch } = useLocation();
  const buscaVinculada = new URLSearchParams(locationSearch).get("busca") ?? "";
  const [search, setSearch] = useState(buscaVinculada);
  const [filterStatus, setFilterStatus] = useState<string>("todos");
  const [filterUnidade, setFilterUnidade] = useState<string>("todos");
  const [filterDataDe, setFilterDataDe] = useState<string>("");
  const [filterDataAte, setFilterDataAte] = useState<string>("");
  const [filterOrigem, setFilterOrigem] = useState<string>("todos");
  const [filterSolicitante, setFilterSolicitante] = useState<string>("todos");
  const [editingReq, setEditingReq] = useState<Requisicao | null>(null);
  const [historicoReq, setHistoricoReq] = useState<Requisicao | null>(null);
  const [visualizacao, setVisualizacao] = useState<{ req: Requisicao } | null>(null);
  const fecharVisualizacao = () => setVisualizacao(null);
  const abrirVisualizacao = (req: Requisicao) => setVisualizacao({ req });
  const [reprovandoReq, setReprovandoReq] = useState<Requisicao | null>(null);
  const [justificativaReprovacao, setJustificativaReprovacao] = useState("");
  const [suspendendoReq, setSuspendendoReq] = useState<Requisicao | null>(null);
  const [justificativaSuspensao, setJustificativaSuspensao] = useState("");
  const [aprovandoReq, setAprovandoReq] = useState<Requisicao | null>(null);
  const [justificativaAprovacao, setJustificativaAprovacao] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);
  useEffect(() => {
    setSearch(buscaVinculada);
    setPage(1);
  }, [buscaVinculada]);

  const colDefs: Record<string, { label: string; className?: string }> = {
    numero: { label: "Nº", className: "pl-5" },
    data: { label: "Data" },
    unidade: { label: "Unidade" },
    cargo: { label: "Cargo" },
    jornada: { label: "Jornada" },
    origem: { label: "Origem" },
    substituido: { label: "Substituído" },
    solicitante: { label: "Solicitante" },
    aprovador: { label: "Aprovador" },
    status: { label: "Status", className: "pr-5" },
  };
  const { order: colOrder, setOrder: setColOrder } = useColumnOrder(
    "requisicao.pessoal.grid",
    ["numero", "data", "unidade", "cargo", "jornada", "origem", "substituido", "solicitante", "aprovador", "status"]
  );

  const [editForm, setEditForm] = useState({
    unidade: "", cargoId: "", jornada: "", cargaHoraria: "",
    tipoContratacao: [] as string[], tipoContratacaoDetalhe: "", internoExterno: "", origemVaga: "", motivoOutros: "",
    funcionarioPromocao: "",
    matricula: "", nomeSubstituido: "", cargoSubstituido: "",
    salarioSubstituido: "", dataDesligamento: "",
    formacao: [] as string[], formacaoDetalhe: "", experiencia: "",
    conhecimentoInformatica: "", atividadesCargo: "", salarioVaga: "",
  });

  const canEdit = (req: Requisicao) => podeEditarRequisicaoPessoal(req.status, editaRpQualquerStatus);

  const isProcessoLiberado = (reqId: string) => {
    const processo = processos.find(p => p.requisicaoId === reqId);
    if (!processo) return false;
    return processo.candidatos.some(c => c.statusLiberacao === "aprovado");
  };

  const openEdit = (req: Requisicao) => {
    if (!canEdit(req)) return;
    setEditForm({
      unidade: req.unidade || "",
      cargoId: req.cargoId || "",
      jornada: req.jornada || "",
      cargaHoraria: req.cargaHoraria || "",
      tipoContratacao: req.tipoContratacao || [],
      tipoContratacaoDetalhe: req.tipoContratacaoDetalhe || "",
      internoExterno: req.internoExterno || "",
      origemVaga: req.origemVaga || "",
      motivoOutros: req.motivoOutros || "",
      funcionarioPromocao: req.funcionarioPromocao || "",
      matricula: req.matricula || "",
      nomeSubstituido: req.nomeSubstituido || "",
      cargoSubstituido: req.cargoSubstituido || "",
      salarioSubstituido: req.salarioSubstituido || "",
      dataDesligamento: req.dataDesligamento || "",
      formacao: req.formacao || [],
      formacaoDetalhe: req.formacaoDetalhe || "",
      experiencia: req.experiencia || "",
      conhecimentoInformatica: req.conhecimentoInformatica || "",
      atividadesCargo: req.atividadesCargo || "",
      salarioVaga: req.salarioVaga || "",
    });
    setEditingReq(req);
  };

  const saveEdit = async () => {
    if (!editingReq) return;
    const cargoObj = cargos.find(c => c.id === editForm.cargoId);
    const salvo = await updateRequisicao(editingReq.id, {
      unidade: editForm.unidade,
      cargoId: editForm.cargoId,
      cargoNome: cargoObj ? `${cargoObj.nome}${cargoObj.nivel ? ` — Nível ${cargoObj.nivel}` : ""}` : editingReq.cargoNome,
      jornada: editForm.jornada,
      cargaHoraria: editForm.cargaHoraria,
      tipoContratacao: editForm.tipoContratacao,
      tipoContratacaoDetalhe: editForm.tipoContratacaoDetalhe,
      internoExterno: editForm.internoExterno,
      origemVaga: editForm.origemVaga,
      motivoOutros: editForm.motivoOutros,
      funcionarioPromocao: editForm.origemVaga === "Promoção" ? editForm.funcionarioPromocao.trim() : "",
      matricula: editForm.matricula,
      nomeSubstituido: editForm.nomeSubstituido,
      cargoSubstituido: editForm.cargoSubstituido,
      salarioSubstituido: editForm.salarioSubstituido,
      dataDesligamento: editForm.dataDesligamento,
      formacao: editForm.formacao,
      formacaoDetalhe: editForm.formacaoDetalhe,
      experiencia: editForm.experiencia,
      conhecimentoInformatica: editForm.conhecimentoInformatica,
      atividadesCargo: editForm.atividadesCargo,
      salarioVaga: editForm.salarioVaga,
    });
    if (!salvo) return;
    toast.success("Requisição atualizada!");
    setEditingReq(null);
  };

  const jornadaOptions = ["Diarista", "Plantão Diurno - PAR", "Plantão Diurno - ÍMPAR", "Plantão Noturno - PAR", "Plantão Noturno - ÍMPAR"];
  const contratacaoOptions = ["Efetivo", "Temporário"];
  const tipoContratacaoOptions = ["Padrão", "PCD", "Estagiário", "Jovem Aprendiz"];
  const internoExternoOptions = ["Interno", "Externo"];
  const origemOptions = ["Afastamento", "Desligamento", "Aumento de Quadro", "Promoção", "Outros"];
  const formacaoOptions = ["Ensino Fundamental", "Ensino Médio", "Ensino Superior", "Curso Técnico", "Outros"];
  const experienciaOptions = ["Não Necessita", "Até 1 ano", "De 1 a 3 anos", "De 3 a 5 anos", "Acima de 5 anos"];

  const handleStatusChange = (req: Requisicao, newStatus: Requisicao["status"], observacao?: string, especial = false) => {
    if (!especial && !podeStatusRP(newStatus)) {
      toast.error(`Você não possui permissão para alterar a requisição para "${newStatus}".`);
      return;
    }
    const nomeAprovador = (newStatus === "Aprovada" || newStatus === "Reprovada") ? usuarioLogado?.nome : undefined;
    updateStatus(req.id, newStatus, nomeAprovador, observacao);

    // Encontrar o cliente pela unidade e enviar WhatsApp
    const cliente = clientes.find((c) => c.nome === req.unidade);
    if (cliente && cliente.telefones.length > 0) {
      const mensagem = `A requisição de contratação do cargo "${req.cargoNome}" para o "${req.unidade}" encontra-se com status de "${newStatus}".${observacao ? `\n\nJustificativa: ${observacao}` : ""}`;
      for (const tel of cliente.telefones) {
        enviarWhatsApp(tel, mensagem).then((result) => {
          if (result.success) {
            toast.success(`WhatsApp enviado para ${tel}`);
          } else {
            toast.error(`Falha ao enviar WhatsApp para ${tel}: ${result.error}`);
          }
        });
      }
    }
  };

  const confirmarAprovacao = () => {
    if (!aprovandoReq) return;
    const just = justificativaAprovacao.trim();
    if (!just) {
      toast.error("Informe a justificativa da aprovação.");
      return;
    }
    handleStatusChange(aprovandoReq, "Aprovada", just);
    setAprovandoReq(null);
    setJustificativaAprovacao("");
    toast.success("Requisição aprovada.");
  };

  const confirmarReprovacao = () => {
    if (!reprovandoReq) return;
    const just = justificativaReprovacao.trim();
    if (!just) {
      toast.error("Informe a justificativa da reprovação.");
      return;
    }
    handleStatusChange(reprovandoReq, "Reprovada", just);
    setReprovandoReq(null);
    setJustificativaReprovacao("");
    toast.success("Requisição reprovada.");
  };

  const confirmarAcaoEspecial = () => {
    if (!acaoEspecial) return;
    if (!podeReverterCancelar) { toast.error("Seu cargo não permite esta ação."); return; }
    const just = justificativaEspecial.trim();
    if (!just) { toast.error("Informe a justificativa."); return; }
    const reverter = acaoEspecial.tipo === "reverter";
    handleStatusChange(acaoEspecial.req, reverter ? "Pendente" : "Cancelada", (reverter ? "Aprovação revertida: " : "Cancelada: ") + just, true);
    toast.success(reverter ? "Aprovação revertida." : "Requisição cancelada.");
    setAcaoEspecial(null); setJustificativaEspecial("");
  };

  const confirmarSuspensao = () => {
    if (!suspendendoReq) return;
    const just = justificativaSuspensao.trim();
    if (!just) {
      toast.error("Informe a justificativa da suspensão.");
      return;
    }
    handleStatusChange(suspendendoReq, "Suspensa", just);
    setSuspendendoReq(null);
    setJustificativaSuspensao("");
    toast.success("Requisição suspensa.");
  };

  const parseDataBR = (d: string): Date | null => {
    const parts = d.split("/");
    if (parts.length !== 3) return null;
    return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
  };

  const filteredRequisicoes = useMemo(() => {
    let result = requisicoes;
    result = filtrarRequisicoesPessoal(result, search);
    if (filterStatus !== "todos") {
      result = result.filter((r) => r.status === filterStatus);
    }
    if (filterUnidade !== "todos") {
      result = result.filter((r) => mesmaUnidade(r.unidade, filterUnidade));
    }
    if (filterOrigem !== "todos") {
      result = result.filter((r) => (r.origemVaga || "") === filterOrigem);
    }
    if (filterSolicitante !== "todos") {
      result = result.filter((r) => (r.solicitante || "") === filterSolicitante);
    }
    if (filterDataDe) {
      const de = new Date(filterDataDe);
      result = result.filter((r) => { const d = parseDataBR(r.dataCriacao); return d && d >= de; });
    }
    if (filterDataAte) {
      const ate = new Date(filterDataAte);
      ate.setHours(23, 59, 59, 999);
      result = result.filter((r) => { const d = parseDataBR(r.dataCriacao); return d && d <= ate; });
    }
    return [...result].sort((a, b) => {
      const da = parseDataBR(a.dataCriacao)?.getTime() ?? 0;
      const db = parseDataBR(b.dataCriacao)?.getTime() ?? 0;
      if (db !== da) return db - da;
      return (b.numero ?? 0) - (a.numero ?? 0);
    });
  }, [requisicoes, search, filterStatus, filterUnidade, filterOrigem, filterSolicitante, filterDataDe, filterDataAte]);

  const unidadesFiltro = useMemo(() => {
    // Uma opção por cliente, mesmo quando requisições antigas guardam uma grafia anterior do nome.
    const ordenadas = opcoesUnidades(
      clientes.filter((c) => c.tipo === "Cliente").map((c) => c.nome || ""),
      requisicoes.map((r) => r.unidade || ""),
    );
    return [{ id: "todos", descricao: "Todas Unidades" }, ...ordenadas.map((n) => ({ id: n, descricao: n }))];
  }, [clientes, requisicoes]);

  const solicitantesUnicos = useMemo(
    () => Array.from(new Set(requisicoes.map((r) => r.solicitante).filter(Boolean))).sort((a, b) =>
      (a as string).localeCompare(b as string)
    ) as string[],
    [requisicoes]
  );
  const solicitantesFiltro = useMemo(
    () => [{ id: "todos", descricao: "Todos Solicitantes" }, ...solicitantesUnicos.map((n) => ({ id: n, descricao: n }))],
    [solicitantesUnicos]
  );


  if (requisicoes.length === 0) {
    return (
      <div className="section-card text-center py-14 text-sm text-muted-foreground animate-fade-up" style={{ animationDelay: "600ms" }}>
        Nenhuma requisição enviada ainda.
      </div>
    );
  }

  return (
    <div className="section-card animate-fade-up overflow-hidden" style={{ animationDelay: "600ms" }}>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
        <h2 className="section-title mb-0">Acompanhamento de Requisições</h2>
        <div className="flex flex-wrap items-center gap-2">
          <BuscaSelect
            label="Filtrar por unidade"
            value={filterUnidade}
            onValueChange={(v) => { setFilterUnidade(v); setPage(1); }}
            options={unidadesFiltro}
            placeholder="Todas Unidades"
            placeholderBusca="Digite parte da unidade..."
            className="min-h-9 w-[220px] py-1 text-xs"
            contentClassName="w-[360px]"
          />
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-9 w-[140px] text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos Status</SelectItem>
              {statusOptions.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterOrigem} onValueChange={setFilterOrigem}>
            <SelectTrigger className="h-9 w-[160px] text-xs">
              <SelectValue placeholder="Origem" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas Origens</SelectItem>
              {origemOptions.map((o) => (
                <SelectItem key={o} value={o}>{o}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <BuscaSelect
            label="Filtrar por solicitante"
            value={filterSolicitante}
            onValueChange={(v) => { setFilterSolicitante(v); setPage(1); }}
            options={solicitantesFiltro}
            placeholder="Todos Solicitantes"
            placeholderBusca="Digite parte do nome..."
            className="min-h-9 w-[190px] py-1 text-xs"
            contentClassName="w-[300px]"
          />
          <Input type="date" value={filterDataDe} onChange={(e) => setFilterDataDe(e.target.value)} className="h-9 w-[140px] text-xs" placeholder="De" title="Data inicial" />
          <Input type="date" value={filterDataAte} onChange={(e) => setFilterDataAte(e.target.value)} className="h-9 w-[140px] text-xs" placeholder="Até" title="Data final" />
          <div className="relative w-52">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Nº, cargo, unidade, solicitante..." aria-label="Pesquisar requisições" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="pl-9 h-9" />
          </div>
        </div>
      </div>
      {filteredRequisicoes.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-10">Nenhum resultado encontrado.</p>
      ) : (
        <div className="overflow-x-auto -mx-5">
          <SortableHeaderRow order={colOrder} onReorder={setColOrder}>
          <Table>
            <TableHeader>
              <TableRow>
                {colOrder.map(key => {
                  const cd = colDefs[key];
                  return cd ? <SortableTableHead key={key} id={key} className={cd.className}>{cd.label}</SortableTableHead> : null;
                })}
                <TableHead className="pr-5 text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginate(filteredRequisicoes, page, pageSize).paginated.map((req, idx) => {
                const cellMap: Record<string, { node: ReactNode; className?: string }> = {
                  numero: {
                    node: (() => {
                      const ps = processos.find((p) => p.requisicaoId === req.id);
                      const total = ps?.candidatos.length ?? 0;
                      const finalizados = ps?.candidatos.filter((c) => c.contratacaoFinalizada).length ?? 0;
                      const estado =
                        finalizados > 0
                          ? "concluido"
                          : req.status === "Cancelada"
                          ? "cancelado"
                          : !ps || total === 0
                          ? "nao_iniciado"
                          : "andamento";
                      const cor =
                        estado === "concluido" ? "bg-emerald-500" : estado === "andamento" ? "bg-amber-500" : estado === "cancelado" ? "bg-gray-400" : "bg-red-500";
                      const titulo =
                        estado === "concluido"
                          ? "Processo seletivo concluído"
                          : estado === "cancelado"
                          ? (ps ? "Processo seletivo cancelado" : "Requisição cancelada")
                          : estado === "andamento"
                          ? "Processo seletivo em andamento"
                          : "Processo seletivo não iniciado";
                      return (
                        <span className="flex items-center gap-2">
                          <span className={`inline-block h-2.5 w-2.5 rounded-full ${cor}`} title={titulo} aria-label={titulo} />
                          {ps ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); navigate(`/processo-seletivo/${req.id}`); }}
                              className="underline underline-offset-2 text-primary hover:opacity-80"
                              title="Abrir processo seletivo vinculado"
                            >
                              {req.numero}
                            </button>
                          ) : (
                            req.numero
                          )}
                        </span>
                      );

                    })(),
                    className: "pl-5 text-sm font-semibold tabular-nums",
                  },
                  data: { node: req.dataCriacao, className: "text-xs tabular-nums whitespace-nowrap" },
                  unidade: { node: req.unidade, className: "text-sm" },
                  cargo: { node: req.cargoNome, className: "text-sm font-medium" },
                  jornada: { node: req.jornada || "—", className: "text-sm" },
                  origem: { node: req.origemVaga || "—", className: "text-sm" },
                  substituido: { node: req.nomeSubstituido || "—", className: "text-sm" },
                  solicitante: { node: req.solicitante || "—", className: "text-sm" },
                  aprovador: { node: req.aprovadoPor || "—", className: "text-sm" },
                  status: { node: <Badge variant="outline" className={`${statusColors[req.status]} text-xs font-medium`}>{req.status}</Badge> },
                };
                return (
                <TableRow key={req.id} className={idx % 2 === 1 ? "bg-gray-200/60 hover:bg-gray-200/80" : "bg-white hover:bg-gray-100/60"}>
                  {colOrder.map(key => {
                    const c = cellMap[key];
                    return <TableCell key={key} className={c?.className}>{c?.node}</TableCell>;
                  })}
                  <TableCell className="pr-5 text-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => abrirVisualizacao(req)}>
                          <Eye className="mr-2 h-4 w-4" /> Visualizar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => gerarPdfRequisicao(req, empresa)}>
                          <FileDown className="mr-2 h-4 w-4" /> Baixar PDF
                        </DropdownMenuItem>
                        {canEdit(req) && (
                          <DropdownMenuItem onClick={() => openEdit(req)}>
                            <Pencil className="mr-2 h-4 w-4" /> Editar
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => setHistoricoReq(req)}>
                          <History className="mr-2 h-4 w-4" /> Histórico
                        </DropdownMenuItem>
                        {req.status === "Aprovada" && (
                          <DropdownMenuItem onClick={() => navigate(`/processo-seletivo/${req.id}`)}>
                            <ClipboardCheck className="mr-2 h-4 w-4" /> Processo Seletivo
                          </DropdownMenuItem>
                        )}
                        {podeReverterCancelar && req.status !== "Cancelada" && req.status !== "Concluída" && (
                          <>
                            <DropdownMenuSeparator />
                            {req.status === "Aprovada" && (
                              <DropdownMenuItem onClick={() => { setAcaoEspecial({ req, tipo: "reverter" }); setJustificativaEspecial(""); }}>
                                <Undo2 className="mr-2 h-4 w-4 text-blue-600" /> Reverter aprovação
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => { setAcaoEspecial({ req, tipo: "cancelar" }); setJustificativaEspecial(""); }}>
                              <Ban className="mr-2 h-4 w-4 text-red-600" /> Cancelar requisição
                            </DropdownMenuItem>
                          </>
                        )}
                        {!isProcessoLiberado(req.id) && req.status !== "Concluída" && req.status !== "Cancelada" && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="text-xs text-muted-foreground">Aprovação</DropdownMenuLabel>
                            {req.status === "Aprovada" ? (
                              <>
                                {podeStatusRP("Suspensa") && (
                                  <DropdownMenuItem onClick={() => { setSuspendendoReq(req); setJustificativaSuspensao(""); }}>
                                    <Clock className="mr-2 h-4 w-4 text-orange-600" /> Suspender
                                  </DropdownMenuItem>
                                )}
                              </>
                            ) : req.status === "Suspensa" ? (
                              <>
                                {podeStatusRP("Aprovada") && (
                                  <DropdownMenuItem onClick={() => { setAprovandoReq(req); setJustificativaAprovacao(""); }}>
                                    <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" /> Reativar (Aprovar)
                                  </DropdownMenuItem>
                                )}
                              </>
                            ) : (
                              <>
                                {req.status !== "Em Análise" && podeStatusRP("Em Análise") && (
                                  <DropdownMenuItem onClick={() => handleStatusChange(req, "Em Análise")}>
                                    <Clock className="mr-2 h-4 w-4 text-blue-600" /> Marcar Em Análise
                                  </DropdownMenuItem>
                                )}
                                {podeStatusRP("Aprovada") && (
                                  <DropdownMenuItem onClick={() => { setAprovandoReq(req); setJustificativaAprovacao(""); }}>
                                    <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" /> Aprovar
                                  </DropdownMenuItem>
                                )}
                                {req.status !== "Reprovada" && podeStatusRP("Reprovada") && (
                                  <DropdownMenuItem onClick={() => { setReprovandoReq(req); setJustificativaReprovacao(""); }}>
                                    <XCircle className="mr-2 h-4 w-4 text-red-600" /> Reprovar
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </SortableHeaderRow>
        </div>
      )}
      {filteredRequisicoes.length > 0 && (
        <PaginationControls currentPage={page} totalItems={filteredRequisicoes.length} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
      )}

      <Dialog open={!!editingReq} onOpenChange={(open) => !open && setEditingReq(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Requisição #{editingReq?.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            {/* Especificação da Vaga */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Especificação da Vaga</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Unidade</label>
                  {clientes.length > 0 ? (
                    <TomadorSelect
                      label="Unidade"
                      placeholder={editForm.unidade || "Selecione o cliente"}
                      options={clientes}
                      value={clientes.find((c) => c.nome === editForm.unidade)?.id || ""}
                      onValueChange={(id) => {
                        const cliente = clientes.find((c) => c.id === id);
                        if (cliente) setEditForm(p => ({ ...p, unidade: cliente.nome }));
                      }}
                    />
                  ) : (
                    <Input value={editForm.unidade} onChange={e => setEditForm(p => ({ ...p, unidade: e.target.value }))} />
                  )}
                </div>
                <div>
                  <label className="field-label">Cargo</label>
                  {cargos.length > 0 ? (
                    <Select value={editForm.cargoId} onValueChange={(v) => {
                      const selected = cargos.find(c => c.id === v);
                      const salarioVigente = selected?.salarios?.length
                        ? [...selected.salarios].sort((a, b) => (b.dataBase || "").localeCompare(a.dataBase || ""))[0]
                        : null;
                      setEditForm(p => ({ ...p, cargoId: v, salarioVaga: salarioVigente?.valor || selected?.salario || p.salarioVaga }));
                    }}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {cargosDisponiveis(cargos, editingReq?.cargoId).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}{c.nivel ? ` — Nível ${c.nivel}` : ""}{c.ativo === false ? " (desabilitado)" : ""}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input value={editForm.cargoId} onChange={e => setEditForm(p => ({ ...p, cargoId: e.target.value }))} />
                  )}
                </div>
                {editForm.salarioVaga && (
                  <div>
                    <label className="field-label">Salário da Vaga</label>
                    <Input readOnly value={`R$ ${editForm.salarioVaga}`} className="bg-muted/50" />
                  </div>
                )}
              </div>
            </div>

            {/* Jornada */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Jornada de Trabalho</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Jornada</label>
                  <Select value={editForm.jornada} onValueChange={(v) => setEditForm(p => ({ ...p, jornada: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {jornadaOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {editForm.jornada === "Diarista" && (
                  <div>
                    <label className="field-label">Carga Horária</label>
                    <Input value={editForm.cargaHoraria} onChange={e => setEditForm(p => ({ ...p, cargaHoraria: e.target.value }))} placeholder="Ex: 44h semanais" />
                  </div>
                )}
              </div>
            </div>

            {/* Tipo de Contratação */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Tipo de Contratação</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Modalidade</label>
                  <Select value={editForm.tipoContratacao[0] || ""} onValueChange={(v) => setEditForm(p => ({ ...p, tipoContratacao: [v] }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {contratacaoOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="field-label">Tipo de contratação</label>
                  <Select value={editForm.tipoContratacaoDetalhe} onValueChange={(v) => setEditForm(p => ({ ...p, tipoContratacaoDetalhe: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {tipoContratacaoOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="field-label">Recrutamento</label>
                  <Select value={editForm.internoExterno} onValueChange={(v) => setEditForm(p => ({ ...p, internoExterno: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {internoExternoOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Origem da Vaga */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Origem da Vaga</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Origem</label>
                  <Select value={editForm.origemVaga} onValueChange={(v) => setEditForm(p => ({ ...p, origemVaga: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {origemOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {editForm.origemVaga === "Promoção" && (
                  <div>
                    <label className="field-label">Funcionário a promover</label>
                    <Input placeholder="Nome do funcionário" value={editForm.funcionarioPromocao} onChange={e => setEditForm(p => ({ ...p, funcionarioPromocao: e.target.value }))} />
                  </div>
                )}
                {editForm.origemVaga === "Outros" && (
                  <div>
                    <label className="field-label">Especifique o motivo</label>
                    <Input value={editForm.motivoOutros} onChange={e => setEditForm(p => ({ ...p, motivoOutros: e.target.value }))} />
                  </div>
                )}
              </div>
            </div>

            {/* Colaborador Substituído */}
            {editForm.origemVaga !== "Aumento de Quadro" && (
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Colaborador Substituído</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="field-label">Matrícula</label>
                    <Input value={editForm.matricula} onChange={e => setEditForm(p => ({ ...p, matricula: e.target.value }))} />
                  </div>
                  <div>
                    <label className="field-label">Nome</label>
                    <Input value={editForm.nomeSubstituido} onChange={e => setEditForm(p => ({ ...p, nomeSubstituido: e.target.value }))} />
                  </div>
                  <div>
                    <label className="field-label">Cargo</label>
                    <Input value={editForm.cargoSubstituido} onChange={e => setEditForm(p => ({ ...p, cargoSubstituido: e.target.value }))} />
                  </div>
                  <div>
                    <label className="field-label">Salário (R$)</label>
                    <Input value={editForm.salarioSubstituido} onChange={e => setEditForm(p => ({ ...p, salarioSubstituido: e.target.value }))} />
                  </div>
                  <div>
                    <label className="field-label">Data de Desligamento</label>
                    <Input type="date" value={editForm.dataDesligamento} onChange={e => setEditForm(p => ({ ...p, dataDesligamento: e.target.value }))} />
                  </div>
                </div>
              </div>
            )}

            {/* Qualificação */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Qualificação da Vaga</h3>
              <div className="space-y-4">
                <div>
                  <label className="field-label">Formação Acadêmica</label>
                  <Select value={editForm.formacao[0] || ""} onValueChange={(v) => setEditForm(p => ({ ...p, formacao: [v] }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {formacaoOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {(editForm.formacao.includes("Ensino Superior") || editForm.formacao.includes("Curso Técnico") || editForm.formacao.includes("Outros")) && (
                    <div className="mt-3">
                      <label className="field-label">Especifique</label>
                      <Input value={editForm.formacaoDetalhe} onChange={e => setEditForm(p => ({ ...p, formacaoDetalhe: e.target.value }))} placeholder="Qual formação?" />
                    </div>
                  )}
                </div>
                <div>
                  <label className="field-label">Tempo de Experiência</label>
                  <Select value={editForm.experiencia} onValueChange={(v) => setEditForm(p => ({ ...p, experiencia: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {experienciaOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="field-label">Conhecimento em Informática</label>
                  <Input value={editForm.conhecimentoInformatica} onChange={e => setEditForm(p => ({ ...p, conhecimentoInformatica: e.target.value }))} />
                </div>
              </div>
            </div>

            {/* Atividades */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Atividades do Cargo</h3>
              <Textarea rows={4} value={editForm.atividadesCargo} onChange={e => setEditForm(p => ({ ...p, atividadesCargo: e.target.value }))} className="resize-none" />
            </div>

            {/* Histórico de Eventos */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Histórico de Eventos</h3>
              <RequisicaoHistoricoTimeline historico={editingReq?.historicoStatus} />
            </div>


            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setEditingReq(null)}>Cancelar</Button>
              <Button onClick={saveEdit}>Salvar Alterações</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!visualizacao} onOpenChange={(open) => { if (!open) fecharVisualizacao(); }}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Requisição #{visualizacao?.req.numero}</DialogTitle>
          </DialogHeader>
          {visualizacao ? <RequisicaoTicket req={visualizacao.req} /> : null}
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => visualizacao && gerarPdfRequisicao(visualizacao.req, empresa)}>
              <FileDown className="mr-2 h-4 w-4" /> Baixar PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!historicoReq} onOpenChange={(open) => !open && setHistoricoReq(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Histórico — Requisição #{historicoReq?.numero}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <RequisicaoHistoricoTimeline historico={historicoReq?.historicoStatus} />
          </div>

        </DialogContent>
      </Dialog>

      <Dialog open={!!aprovandoReq} onOpenChange={(open) => { if (!open) { setAprovandoReq(null); setJustificativaAprovacao(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Aprovar Requisição #{aprovandoReq?.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="field-label">Justificativa da aprovação <span className="text-red-600">*</span></label>
            <Textarea
              value={justificativaAprovacao}
              onChange={(e) => setJustificativaAprovacao(e.target.value)}
              placeholder="Descreva o motivo/justificativa da aprovação..."
              rows={5}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setAprovandoReq(null); setJustificativaAprovacao(""); }}>Cancelar</Button>
            <Button onClick={confirmarAprovacao}>
              <CheckCircle2 className="mr-2 h-4 w-4" /> Confirmar Aprovação
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!reprovandoReq} onOpenChange={(open) => { if (!open) { setReprovandoReq(null); setJustificativaReprovacao(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reprovar Requisição #{reprovandoReq?.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="field-label">Justificativa da reprovação <span className="text-red-600">*</span></label>
            <Textarea
              value={justificativaReprovacao}
              onChange={(e) => setJustificativaReprovacao(e.target.value)}
              placeholder="Descreva o motivo da reprovação..."
              rows={5}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setReprovandoReq(null); setJustificativaReprovacao(""); }}>Cancelar</Button>
            <Button variant="destructive" onClick={confirmarReprovacao}>
              <XCircle className="mr-2 h-4 w-4" /> Confirmar Reprovação
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!suspendendoReq} onOpenChange={(open) => { if (!open) { setSuspendendoReq(null); setJustificativaSuspensao(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Suspender Requisição #{suspendendoReq?.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="field-label">Justificativa da suspensão <span className="text-red-600">*</span></label>
            <Textarea
              value={justificativaSuspensao}
              onChange={(e) => setJustificativaSuspensao(e.target.value)}
              placeholder="Descreva o motivo da suspensão..."
              rows={5}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setSuspendendoReq(null); setJustificativaSuspensao(""); }}>Cancelar</Button>
            <Button onClick={confirmarSuspensao} className="bg-orange-600 hover:bg-orange-700 text-white">
              <Clock className="mr-2 h-4 w-4" /> Confirmar Suspensão
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!acaoEspecial} onOpenChange={(open) => { if (!open) { setAcaoEspecial(null); setJustificativaEspecial(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{acaoEspecial?.tipo === "reverter" ? "Reverter aprovação" : "Cancelar requisição"} #{acaoEspecial?.req.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              {acaoEspecial?.tipo === "reverter" ? "A requisição voltará para Pendente e precisará ser aprovada novamente." : "A requisição ficará como Cancelada e não poderá mais ser movimentada."}
            </p>
            <label className="field-label">Justificativa <span className="text-red-600">*</span></label>
            <Textarea value={justificativaEspecial} onChange={(e) => setJustificativaEspecial(e.target.value)} rows={4} autoFocus />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setAcaoEspecial(null); setJustificativaEspecial(""); }}>Voltar</Button>
            <Button onClick={confirmarAcaoEspecial} className={acaoEspecial?.tipo === "cancelar" ? "bg-red-600 hover:bg-red-700 text-white" : ""}>Confirmar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RequisicaoGrid;
