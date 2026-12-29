import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Search, Wrench, ListChecks, Activity, Calendar, ChevronDown, ChevronUp, FileBarChart, FilePlus2, Printer, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { DoubleConfirmDelete, useDoubleConfirmDelete } from "@/components/DoubleConfirmDelete";
import { usePlanosManutencao, type PlanoManutencao, type PlanoAtividade, type ChecklistItem } from "@/contexts/PlanosManutencaoContext";
import RelatorioPlanosManutencaoDialog from "@/components/RelatorioPlanosManutencaoDialog";
import { useClientes } from "@/contexts/ClientesContext";
import TomadorSelect from "@/components/financeiro/TomadorSelect";
import { contratoAoEscolherCliente, numerosContratoCliente } from "@/lib/contratoPlanoManutencao";
import { useEquipamentos } from "@/contexts/EquipamentosContext";
import { useResponsaveisTecnicos } from "@/contexts/ResponsaveisTecnicosContext";
import { Checkbox } from "@/components/ui/checkbox";
import { useOsPreventivaPlano } from "@/hooks/useOsPreventivaPlano";
import { separarPorOs, temOsAberta } from "@/lib/osPreventivaPlano";
import { OrdensServicoProvider } from "@/contexts/OrdensServicoContext";
import { OrcamentosProvider } from "@/contexts/OrcamentosContext";
import { usePermissao } from "@/hooks/usePermissao";
import { useSco } from "@/contexts/ScoContext";
import { useI0 } from "@/contexts/I0Context";
import ItensContratoPlano, { ResumoValores, brl, type ItemCatalogoContrato } from "@/components/plano/ItensContratoPlano";
import { contratoDoPlano, tabelaDoContrato, resumoItensPlano, itensExecutados, valorItem, type ItemPlano } from "@/lib/itensPlanoManutencao";
import { primeiroBdiInformado } from "@/lib/bdisContrato";
import { useFuncionarios } from "@/contexts/FuncionariosContext";
import BuscaSelect from "@/components/BuscaSelect";
import { responsaveisDoCliente } from "@/lib/responsavelPlanoManutencao";
import SetoresPlanoSelect from "@/components/plano/SetoresPlanoSelect";
import { resumoLocalSetores, setoresDoLocal, type LocalCadastro, type SetorPlano } from "@/lib/localSetoresPlano";

const PERIODICIDADES = ["Diária", "Semanal", "Quinzenal", "Mensal", "Bimestral", "Trimestral", "Semestral", "Anual"];
const PRIORIDADES = ["Baixa", "Média", "Alta", "Crítica"];
const TIPOS_ATIVIDADE = ["Preventiva", "Preditiva", "Inspeção", "Lubrificação", "Limpeza", "Calibração"];
const STATUS_PLANO = ["Ativo", "Suspenso", "Encerrado"];
const STATUS_ATIVIDADE = ["Pendente", "Em Dia", "Atrasada", "Concluída"];

function calcularProximaData(ultima: string, periodicidade: string): string {
  if (!ultima) return "";
  const data = new Date(ultima);
  if (isNaN(data.getTime())) return "";
  const dias: Record<string, number> = {
    "Diária": 1, "Semanal": 7, "Quinzenal": 15, "Mensal": 30,
    "Bimestral": 60, "Trimestral": 90, "Semestral": 180, "Anual": 365,
  };
  data.setDate(data.getDate() + (dias[periodicidade] || 30));
  return data.toISOString().slice(0, 10);
}

function PlanoManutencaoContent() {
  const { planos, atividades, execucoes, addPlano, updatePlano, deletePlano,
    addAtividade, updateAtividade, deleteAtividade, addExecucao } = usePlanosManutencao();
  const { clientes } = useClientes();
  const { equipamentos } = useEquipamentos();
  const { responsaveis } = useResponsaveisTecnicos();
  const { deleteId, requestDelete, cancelDelete } = useDoubleConfirmDelete();
  const { tem } = usePermissao();
  const podeExcluir = tem("plano_manutencao.excluir");

  const clientesList = useMemo(() => clientes.filter(c => c.tipo === "Cliente"), [clientes]);
  const [search, setSearch] = useState("");
  const [filtroCliente, setFiltroCliente] = useState("todos");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<PlanoManutencao>>({
    titulo: "", cliente_id: "", cliente_nome: "", contrato: "",
    vigencia_inicio: "", vigencia_fim: "", responsavel_tecnico_id: "",
    responsavel_tecnico_nome: "", status: "Ativo", escopo: "", observacoes: "",
    equipamentos_cobertos: [], anexos: [],
  });

  const [detailPlano, setDetailPlano] = useState<PlanoManutencao | null>(null);
  const [relatorioOpen, setRelatorioOpen] = useState(false);

  const planosFiltrados = useMemo(() => {
    return planos.filter(p => {
      if (search && !p.titulo.toLowerCase().includes(search.toLowerCase()) &&
          !p.cliente_nome.toLowerCase().includes(search.toLowerCase()) &&
          !p.contrato.toLowerCase().includes(search.toLowerCase())) return false;
      if (filtroCliente !== "todos" && p.cliente_id !== filtroCliente) return false;
      if (filtroStatus !== "todos" && p.status !== filtroStatus) return false;
      return true;
    });
  }, [planos, search, filtroCliente, filtroStatus]);

  const { paginated } = paginate(planosFiltrados, page, pageSize);

  const resetForm = () => {
    setForm({
      titulo: "", cliente_id: "", cliente_nome: "", contrato: "",
      vigencia_inicio: "", vigencia_fim: "", responsavel_tecnico_id: "",
      responsavel_tecnico_nome: "", status: "Ativo", escopo: "", observacoes: "",
      equipamentos_cobertos: [], anexos: [],
    });
    setEditingId(null);
  };

  const handleSubmit = async () => {
    if (!form.titulo || !form.cliente_id) {
      toast.error("Preencha título e cliente.");
      return;
    }
    if (editingId) {
      await updatePlano(editingId, form);
    } else {
      await addPlano(form);
    }
    resetForm();
  };

  const handleEdit = (p: PlanoManutencao) => {
    setForm(p);
    setEditingId(p.id);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmDelete = async () => {
    if (!podeExcluir) {
      toast.error("Você não possui permissão para excluir planos de manutenção.");
      cancelDelete();
      return;
    }
    if (deleteId) {
      await deletePlano(deleteId);
      cancelDelete();
    }
  };

  const handleClienteChange = (id: string) => {
    const c = clientesList.find(cl => cl.id === id);
    setForm(prev => ({
      ...prev, cliente_id: id, cliente_nome: c?.nome || "",
      contrato: id === prev.cliente_id ? prev.contrato : contratoAoEscolherCliente(numerosContratoCliente(c)),
    }));
  };

  // Contratos do cliente escolhido; o número já gravado no plano continua na lista.
  const contratosDoCliente = useMemo(() => {
    const numeros = numerosContratoCliente(clientesList.find(cl => cl.id === form.cliente_id));
    const atual = (form.contrato || "").trim();
    return atual && numeros.length > 0 && !numeros.includes(atual) ? [atual, ...numeros] : numeros;
  }, [clientesList, form.cliente_id, form.contrato]);

  const handleResponsavelChange = (id: string) => {
    const r = responsaveis.find(rt => rt.id === id);
    setForm(prev => ({
      ...prev,
      responsavel_tecnico_id: id,
      responsavel_tecnico_nome: r?.nome || "",
    }));
  };

  const conformidadePlano = (planoId: string): number => {
    const ats = atividades.filter(a => a.plano_id === planoId);
    if (ats.length === 0) return 0;
    const exec = ats.filter(a => a.ultima_execucao).length;
    return Math.round((exec / ats.length) * 100);
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Wrench className="h-7 w-7 text-primary" />
          <h1 className="text-xl sm:text-2xl md:text-3xl font-serif font-bold">Plano de Manutenção Preventiva</h1>
        </div>
        <Button variant="outline" onClick={() => setRelatorioOpen(true)} className="gap-2">
          <FileBarChart className="h-4 w-4" /> Relatórios
        </Button>
      </div>

      {/* Formulário */}
      <Card>
        <CardHeader className="cursor-pointer flex flex-row items-center justify-between" onClick={() => setFormOpen(o => !o)}>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            {editingId ? "Editar Plano" : "Novo Plano de Manutenção"}
          </CardTitle>
          {formOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </CardHeader>
        {formOpen && (
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Título *</Label>
                <Input value={form.titulo || ""} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))}
                  placeholder="Ex: Manutenção predial — Sede Central" />
              </div>
              <div>
                <Label>Contrato</Label>
                {contratosDoCliente.length > 0 ? (
                  <Select value={form.contrato || ""} onValueChange={v => setForm(p => ({ ...p, contrato: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione o contrato do cliente" /></SelectTrigger>
                    <SelectContent>
                      {contratosDoCliente.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={form.contrato || ""} onChange={e => setForm(p => ({ ...p, contrato: e.target.value }))}
                    placeholder={form.cliente_id ? "Cliente sem contrato cadastrado" : "Selecione o cliente"} />
                )}
              </div>
              <div>
                <Label>Cliente *</Label>
                <TomadorSelect
                  value={form.cliente_id || ""}
                  onValueChange={handleClienteChange}
                  options={clientesList}
                  label="Cliente do plano de manutenção"
                  placeholder="Selecione o cliente..."
                />
              </div>
              <div>
                <Label>Responsável Técnico</Label>
                <Select value={form.responsavel_tecnico_id || ""} onValueChange={handleResponsavelChange}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {responsaveis.map(r => <SelectItem key={r.id} value={r.id}>{r.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Vigência Início</Label>
                <Input type="date" value={form.vigencia_inicio || ""} onChange={e => setForm(p => ({ ...p, vigencia_inicio: e.target.value }))} />
              </div>
              <div>
                <Label>Vigência Fim</Label>
                <Input type="date" value={form.vigencia_fim || ""} onChange={e => setForm(p => ({ ...p, vigencia_fim: e.target.value }))} />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status || "Ativo"} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_PLANO.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Escopo</Label>
              <Textarea rows={2} value={form.escopo || ""} onChange={e => setForm(p => ({ ...p, escopo: e.target.value }))}
                placeholder="Descreva o escopo do plano (ex: manutenção predial, elétrica, hidráulica...)" />
            </div>
            <div>
              <Label>Observações</Label>
              <Textarea rows={2} value={form.observacoes || ""} onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))} />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSubmit}>{editingId ? "Atualizar" : "Cadastrar"} Plano</Button>
              {editingId && <Button variant="outline" onClick={resetForm}>Cancelar</Button>}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Lista */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ListChecks className="h-5 w-5" /> Planos Cadastrados</CardTitle>
          <div className="flex flex-wrap gap-2 mt-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar por título, cliente, contrato..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={filtroCliente} onValueChange={setFiltroCliente}>
              <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os clientes</SelectItem>
                {clientesList.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filtroStatus} onValueChange={setFiltroStatus}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos status</SelectItem>
                {STATUS_PLANO.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Contrato</TableHead>
                <TableHead>Vigência</TableHead>
                <TableHead>Atividades</TableHead>
                <TableHead>Conformidade</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-6">Nenhum plano cadastrado.</TableCell></TableRow>
              ) : paginated.map(p => {
                const ats = atividades.filter(a => a.plano_id === p.id);
                const conf = conformidadePlano(p.id);
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.titulo}</TableCell>
                    <TableCell>{p.cliente_nome}</TableCell>
                    <TableCell>{p.contrato || "-"}</TableCell>
                    <TableCell className="text-xs">
                      {p.vigencia_inicio ? new Date(p.vigencia_inicio).toLocaleDateString("pt-BR") : "-"} a{" "}
                      {p.vigencia_fim ? new Date(p.vigencia_fim).toLocaleDateString("pt-BR") : "-"}
                    </TableCell>
                    <TableCell>{ats.length}</TableCell>
                    <TableCell>
                      <Badge variant={conf >= 80 ? "default" : conf >= 50 ? "secondary" : "destructive"}>{conf}%</Badge>
                    </TableCell>
                    <TableCell><Badge variant="outline">{p.status}</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setDetailPlano(p)} title="Atividades & Execuções">
                          <Activity className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleEdit(p)} title="Editar">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => requestDelete(p.id)} title="Excluir">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <PaginationControls
            currentPage={page} pageSize={pageSize} totalItems={planosFiltrados.length}
            onPageChange={setPage} onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>

      {/* Detalhes (atividades + execuções) */}
      <PlanoDetailDialog
        plano={detailPlano}
        onClose={() => setDetailPlano(null)}
        atividades={atividades.filter(a => a.plano_id === detailPlano?.id)}
        execucoes={execucoes.filter(e => e.plano_id === detailPlano?.id)}
        equipamentos={equipamentos}
        contratos={clientes.find(c => c.id === detailPlano?.cliente_id)?.contratos ?? []}
        locais={clientes.find(c => c.id === detailPlano?.cliente_id)?.locais ?? []}
        onAddAtividade={addAtividade}
        onUpdateAtividade={updateAtividade}
        onDeleteAtividade={async (id: string) => {
          if (!podeExcluir) {
            toast.error("Você não possui permissão para excluir atividades.");
            return;
          }
          return deleteAtividade(id);
        }}
        onAddExecucao={addExecucao}
      />

      <DoubleConfirmDelete
        open={!!deleteId}
        onOpenChange={(o) => !o && cancelDelete()}
        onConfirm={confirmDelete}
      />

      <RelatorioPlanosManutencaoDialog
        open={relatorioOpen}
        onOpenChange={setRelatorioOpen}
        planos={planos}
        atividades={atividades}
        execucoes={execucoes}
      />
    </div>
  );
}

// ====================== Detail Dialog ======================
function PlanoDetailDialog({
  plano, onClose, atividades, execucoes, equipamentos, contratos, locais,
  onAddAtividade, onUpdateAtividade, onDeleteAtividade, onAddExecucao,
}: {
  plano: PlanoManutencao | null;
  onClose: () => void;
  atividades: PlanoAtividade[];
  execucoes: any[];
  equipamentos: any[];
  contratos: Array<{ numero?: string; bdi?: string; mesSco?: string; anoSco?: string }>;
  locais: LocalCadastro[];
  onAddAtividade: (a: Partial<PlanoAtividade>) => Promise<any>;
  onUpdateAtividade: (id: string, a: Partial<PlanoAtividade>) => Promise<any>;
  onDeleteAtividade: (id: string) => Promise<any>;
  onAddExecucao: (e: any) => Promise<any>;
}) {
  const [tab, setTab] = useState("atividades");
  const [atvForm, setAtvForm] = useState<Partial<PlanoAtividade>>({
    descricao: "", equipamento_id: "", equipamento_nome: "", tipo: "Preventiva",
    periodicidade: "Mensal", prioridade: "Média", responsavel: "",
      local_id: "", local_descricao: "", setores: [],
    checklist: [], itens: [], proxima_execucao: "", status: "Pendente", observacoes: "",
  });
  const [editAtvId, setEditAtvId] = useState<string | null>(null);
  const [novoCheckItem, setNovoCheckItem] = useState("");

  const [execAtividade, setExecAtividade] = useState<PlanoAtividade | null>(null);
  const [execForm, setExecForm] = useState({
    data_execucao: new Date().toISOString().slice(0, 10),
    responsavel: "", observacoes: "", percentual_conformidade: 100, gerar_os: false,
  });

  const [execQtds, setExecQtds] = useState<Record<string, string>>({});
  // O.S. Preventiva das atividades: geração, impressão individual e em lote
  const osPlano = useOsPreventivaPlano();
  const { tem } = usePermissao();
  const podeGerarOs = tem("plano_manutencao.gerar_os");
  const podeImprimirOs = tem("ordem_servico.exportar_pdf");
  const [selAtv, setSelAtv] = useState<Set<string>>(new Set());
  const { scos } = useSco();
  const { items: i0Items } = useI0();

  // Tabela de preços e BDI vêm do contrato do cliente indicado no plano (mesma origem dos itens da O.S.)
  const contrato = contratoDoPlano(contratos, plano?.contrato);
  const tabela = tabelaDoContrato(contrato);
  const bdiContrato = primeiroBdiInformado([contrato?.bdi]) ?? 0;
  const mesTabela = tabela?.mes ?? 0;
  const anoTabela = tabela?.ano ?? 0;
  const catalogo = useMemo<ItemCatalogoContrato[]>(() => {
    if (!mesTabela || !anoTabela) return [];
    const valores = new Map<string, number>();
    for (const i of i0Items) if (i.mes === mesTabela && i.ano === anoTabela) valores.set(i.codSco, i.valor);
    return scos.filter(s => valores.has(s.codSco)).map(s => ({
      codigo: s.codSco, descricao: s.descricaoSco, unidade: s.unidade, tipo: s.tipo, valor: valores.get(s.codSco) ?? 0,
    }));
  }, [scos, i0Items, mesTabela, anoTabela]);
  // Responsável: funcionários vinculados ao cliente do plano (o nome já gravado continua na lista)
  const { funcionarios } = useFuncionarios();
  const clientePlanoId = plano?.cliente_id;
  const responsavelAtv = atvForm.responsavel;
  const responsavelExec = execForm.responsavel;
  const responsaveisAtv = useMemo(() => responsaveisDoCliente(funcionarios, clientePlanoId, responsavelAtv), [funcionarios, clientePlanoId, responsavelAtv]);
  const responsaveisExec = useMemo(() => responsaveisDoCliente(funcionarios, clientePlanoId, responsavelExec), [funcionarios, clientePlanoId, responsavelExec]);
  const semFuncionarios = "Nenhum funcionário vinculado ao cliente";
  // Local e setores: cadastro de locais do cliente do plano; trocar o local limpa os setores marcados
  const localAtvId = atvForm.local_id || "";
  const localAtvDescricao = atvForm.local_descricao || "";
  const setoresAtv = useMemo<SetorPlano[]>(() => atvForm.setores ?? [], [atvForm.setores]);
  const opcoesLocal = useMemo(() => {
    const lista = locais.filter(l => l.id).map(l => ({ id: l.id, descricao: l.descricao || "(sem nome)" }))
      .sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR", { sensitivity: "base", numeric: true }));
    if (localAtvId && !lista.some(l => l.id === localAtvId)) lista.push({ id: localAtvId, descricao: localAtvDescricao || "(local removido do cadastro)" });
    return lista;
  }, [locais, localAtvId, localAtvDescricao]);
  const opcoesSetores = useMemo(() => setoresDoLocal(locais.find(l => l.id === localAtvId), setoresAtv), [locais, localAtvId, setoresAtv]);
  const rotuloTabela = tabela ? `${String(tabela.mes).padStart(2, "0")}/${tabela.ano}` : "";

  if (!plano) return null;

  // Sem seleção, os botões de lote valem para todas as atividades do plano
  const selecionadas = atividades.filter(a => selAtv.has(a.id));
  const alvoLote = selecionadas.length > 0 ? selecionadas : atividades;
  const { semOs: loteSemOs, comOs: loteComOs } = separarPorOs(alvoLote);
  const todasMarcadas = atividades.length > 0 && selecionadas.length === atividades.length;
  const alternarAtv = (id: string) => setSelAtv(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const abrirExecucao = (a: PlanoAtividade) => {
    setExecQtds(Object.fromEntries((a.itens ?? []).map(i => [i.id, String(i.quantidade)])));
    setExecForm(p => ({ ...p, responsavel: a.responsavel || "" }));
    setExecAtividade(a);
  };
  const itensExec = itensExecutados(execAtividade?.itens, execQtds);
  const resumoExec = resumoItensPlano(itensExec.map(i => ({ valorUnitario: i.valorUnitario, quantidade: i.quantidadeExecutada })), bdiContrato);

  const equipamentosCliente = equipamentos.filter(e => e.cliente_id === plano.cliente_id);

  const resetAtv = () => {
    setAtvForm({
      descricao: "", equipamento_id: "", equipamento_nome: "", tipo: "Preventiva",
      periodicidade: "Mensal", prioridade: "Média", responsavel: "",
      local_id: "", local_descricao: "", setores: [],
      checklist: [], itens: [], proxima_execucao: "", status: "Pendente", observacoes: "",
    });
    setEditAtvId(null);
  };

  const salvarAtividade = async () => {
    if (!atvForm.descricao) { toast.error("Informe a descrição."); return; }
    const payload = { ...atvForm, plano_id: plano.id };
    if (editAtvId) await onUpdateAtividade(editAtvId, payload);
    else await onAddAtividade(payload);
    resetAtv();
  };

  const addChecklistItem = () => {
    if (!novoCheckItem.trim()) return;
    const item: ChecklistItem = { id: crypto.randomUUID(), descricao: novoCheckItem.trim() };
    setAtvForm(prev => ({ ...prev, checklist: [...(prev.checklist || []), item] }));
    setNovoCheckItem("");
  };

  const removeChecklistItem = (id: string) => {
    setAtvForm(prev => ({ ...prev, checklist: (prev.checklist || []).filter(i => i.id !== id) }));
  };

  const editarAtividade = (a: PlanoAtividade) => {
    setAtvForm(a);
    setEditAtvId(a.id);
  };

  const registrarExecucao = async () => {
    if (!execAtividade) return;
    // A execução leva as quantidades executadas para a O.S. Preventiva da atividade e a conclui
    const { os_id: osId, os_numero: osNumero } = await osPlano.concluirNaExecucao({
      plano, atividade: execAtividade, bdi: bdiContrato, itens: itensExec,
      data: execForm.data_execucao, descricao: execForm.observacoes, gerarSeFaltar: execForm.gerar_os && podeGerarOs,
    });
    await onAddExecucao({
      plano_id: plano.id,
      atividade_id: execAtividade.id,
      data_execucao: execForm.data_execucao,
      responsavel: execForm.responsavel,
      observacoes: execForm.observacoes,
      percentual_conformidade: execForm.percentual_conformidade,
      checklist_resultado: execAtividade.checklist || [],
      os_id: osId,
      os_numero: osNumero,
      evidencias: [],
      itens: itensExec,
      bdi: resumoExec.bdi,
      valor_itens: resumoExec.itens,
      valor_total: resumoExec.total,
    });
    // atualiza próxima execução
    const proxima = calcularProximaData(execForm.data_execucao, execAtividade.periodicidade);
    // O ciclo foi cumprido: a O.S. fica no histórico da execução e a atividade fica livre para a próxima O.S.
    await onUpdateAtividade(execAtividade.id, { ...(proxima ? { proxima_execucao: proxima, status: "Em Dia" } : {}), os_id: "", os_numero: 0 });
    setExecAtividade(null);
    setExecForm({ data_execucao: new Date().toISOString().slice(0, 10), responsavel: "", observacoes: "", percentual_conformidade: 100, gerar_os: false });
  };

  return (
    <>
      <Dialog open={!!plano} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" /> {plano.titulo}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">{plano.cliente_nome} {plano.contrato && `• Contrato ${plano.contrato}`}</p>
          </DialogHeader>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="atividades">Atividades ({atividades.length})</TabsTrigger>
              <TabsTrigger value="execucoes">Execuções ({execucoes.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="atividades" className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">{editAtvId ? "Editar Atividade" : "Nova Atividade"}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="md:col-span-2">
                      <Label>Descrição *</Label>
                      <Input value={atvForm.descricao || ""} onChange={e => setAtvForm(p => ({ ...p, descricao: e.target.value }))}
                        placeholder="Ex: Inspeção mensal do quadro elétrico geral" />
                    </div>
                    <div>
                      <Label>Local</Label>
                      <BuscaSelect value={localAtvId} options={opcoesLocal} disabled={opcoesLocal.length === 0}
                        onValueChange={v => setAtvForm(p => (v === p.local_id ? p : { ...p, local_id: v, local_descricao: opcoesLocal.find(l => l.id === v)?.descricao ?? "", setores: [] }))}
                        placeholder={opcoesLocal.length ? "Selecione o local" : "Cliente sem locais cadastrados"}
                        placeholderBusca="Digite o local..." />
                    </div>
                    <div>
                      <Label>Setores</Label>
                      <SetoresPlanoSelect opcoes={opcoesSetores} selecionados={setoresAtv}
                        onChange={setores => setAtvForm(p => ({ ...p, setores }))}
                        disabled={!localAtvId || opcoesSetores.length === 0}
                        placeholder={!localAtvId ? "Escolha o local primeiro" : opcoesSetores.length ? "Selecione um ou mais setores" : "Local sem setores cadastrados"} />
                    </div>
                    <div>
                      <Label>Equipamento</Label>
                      <Select value={atvForm.equipamento_id || "nenhum"} onValueChange={(v) => {
                        const eq = equipamentosCliente.find(e => e.id === v);
                        setAtvForm(p => ({ ...p, equipamento_id: v === "nenhum" ? "" : v, equipamento_nome: eq?.equipamento || eq?.tag || "" }));
                      }}>
                        <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nenhum">— Nenhum —</SelectItem>
                          {equipamentosCliente.map(e => (
                            <SelectItem key={e.id} value={e.id}>{e.tag} — {e.equipamento}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Tipo</Label>
                      <Select value={atvForm.tipo} onValueChange={v => setAtvForm(p => ({ ...p, tipo: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{TIPOS_ATIVIDADE.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Periodicidade</Label>
                      <Select value={atvForm.periodicidade} onValueChange={v => setAtvForm(p => ({ ...p, periodicidade: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{PERIODICIDADES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Prioridade</Label>
                      <Select value={atvForm.prioridade} onValueChange={v => setAtvForm(p => ({ ...p, prioridade: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{PRIORIDADES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Responsável</Label>
                      <BuscaSelect value={atvForm.responsavel || ""} onValueChange={v => setAtvForm(p => ({ ...p, responsavel: v }))}
                        options={responsaveisAtv} disabled={responsaveisAtv.length === 0}
                        placeholder={responsaveisAtv.length ? "Selecione o funcionário" : semFuncionarios}
                        placeholderBusca="Digite o nome..." />
                    </div>
                    <div>
                      <Label>Próxima Execução</Label>
                      <Input type="date" value={atvForm.proxima_execucao || ""} onChange={e => setAtvForm(p => ({ ...p, proxima_execucao: e.target.value }))} />
                    </div>
                  </div>

                  <div>
                    <Label>Checklist de Tarefas</Label>
                    <div className="flex gap-2 mt-1">
                      <Input value={novoCheckItem} onChange={e => setNovoCheckItem(e.target.value)}
                        placeholder="Item do checklist" onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addChecklistItem())} />
                      <Button type="button" variant="outline" onClick={addChecklistItem}><Plus className="h-4 w-4" /></Button>
                    </div>
                    <div className="space-y-1 mt-2">
                      {(atvForm.checklist || []).map(item => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 bg-muted/50 px-3 py-1.5 rounded">
                          <span className="text-sm">{item.descricao}</span>
                          <Button size="sm" variant="ghost" onClick={() => removeChecklistItem(item.id)}>
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <ItensContratoPlano
                    itens={(atvForm.itens ?? []) as ItemPlano[]}
                    onChange={(itens) => setAtvForm(p => ({ ...p, itens }))}
                    catalogo={catalogo} bdi={bdiContrato} tabela={rotuloTabela}
                  />

                  <div className="flex gap-2">
                    <Button onClick={salvarAtividade}>{editAtvId ? "Atualizar" : "Adicionar"} Atividade</Button>
                    {editAtvId && <Button variant="outline" onClick={resetAtv}>Cancelar</Button>}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Atividades Cadastradas</CardTitle>
                  <div className="flex flex-wrap items-center gap-2">
                    {selecionadas.length > 0 && <span className="text-xs text-muted-foreground">{selecionadas.length} selecionada(s)</span>}
                    {podeGerarOs && (
                      <Button size="sm" variant="outline" disabled={osPlano.ocupado || loteSemOs.length === 0}
                        onClick={() => osPlano.gerar(plano, alvoLote, bdiContrato)}>
                        {osPlano.ocupado ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FilePlus2 className="mr-2 h-4 w-4" />}
                        Gerar O.S. Preventiva ({loteSemOs.length})
                      </Button>
                    )}
                    {podeImprimirOs && (
                      <Button size="sm" variant="outline" disabled={osPlano.ocupado || loteComOs.length === 0}
                        onClick={() => osPlano.imprimir(alvoLote)}>
                        <Printer className="mr-2 h-4 w-4" /> Imprimir O.S. em lote ({loteComOs.length})
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-8">
                          <Checkbox aria-label="Selecionar todas as atividades" checked={todasMarcadas}
                            onCheckedChange={v => setSelAtv(v ? new Set(atividades.map(a => a.id)) : new Set())} />
                        </TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead>O.S.</TableHead>
                        <TableHead>Local / Setores</TableHead>
                        <TableHead>Equipamento</TableHead>
                        <TableHead>Periodicidade</TableHead>
                        <TableHead className="text-right">Valor previsto</TableHead>
                        <TableHead>Próx. Exec.</TableHead>
                        <TableHead>Última</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {atividades.length === 0 ? (
                        <TableRow><TableCell colSpan={11} className="text-center text-muted-foreground py-4">Nenhuma atividade.</TableCell></TableRow>
                      ) : atividades.map(a => (
                        <TableRow key={a.id}>
                          <TableCell>
                            <Checkbox aria-label={`Selecionar ${a.descricao}`} checked={selAtv.has(a.id)} onCheckedChange={() => alternarAtv(a.id)} />
                          </TableCell>
                          <TableCell className="font-medium">{a.descricao}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {temOsAberta(a) ? <Badge variant="secondary">OS {a.os_numero}</Badge> : <span className="text-xs text-muted-foreground">-</span>}
                          </TableCell>
                          <TableCell className="text-xs" title={(a.setores ?? []).map(s => s.pavimento_descricao ? `${s.pavimento_descricao} — ${s.setor_descricao}` : s.setor_descricao).join("\n")}>
                            {resumoLocalSetores(a.local_descricao, a.setores) || "-"}
                          </TableCell>
                          <TableCell className="text-xs">{a.equipamento_nome || "-"}</TableCell>
                          <TableCell>{a.periodicidade}</TableCell>
                          <TableCell className="text-right text-xs whitespace-nowrap">
                            {(a.itens ?? []).length > 0 ? brl(resumoItensPlano(a.itens, bdiContrato).total) : "-"}
                          </TableCell>
                          <TableCell className="text-xs">{a.proxima_execucao ? new Date(a.proxima_execucao).toLocaleDateString("pt-BR") : "-"}</TableCell>
                          <TableCell className="text-xs">{a.ultima_execucao ? new Date(a.ultima_execucao).toLocaleDateString("pt-BR") : "-"}</TableCell>
                          <TableCell><Badge variant="outline">{a.status}</Badge></TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {!temOsAberta(a) && podeGerarOs && (
                                <Button size="sm" variant="ghost" disabled={osPlano.ocupado} title="Gerar O.S. Preventiva"
                                  aria-label={`Gerar O.S. Preventiva de ${a.descricao}`} onClick={() => osPlano.gerar(plano, [a], bdiContrato)}>
                                  <FilePlus2 className="h-4 w-4 text-primary" />
                                </Button>
                              )}
                              {temOsAberta(a) && podeImprimirOs && (
                                <Button size="sm" variant="ghost" disabled={osPlano.ocupado} title={`Imprimir OS ${a.os_numero}`}
                                  aria-label={`Imprimir OS ${a.os_numero}`} onClick={() => osPlano.imprimir([a])}>
                                  <Printer className="h-4 w-4" />
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" onClick={() => abrirExecucao(a)} title="Registrar execução">
                                <Calendar className="h-4 w-4 text-primary" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => editarAtividade(a)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => onDeleteAtividade(a.id)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="execucoes">
              <Card>
                <CardHeader><CardTitle className="text-base">Histórico de Execuções</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Atividade</TableHead>
                        <TableHead>Responsável</TableHead>
                        <TableHead>Conformidade</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead>OS</TableHead>
                        <TableHead>Observações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {execucoes.length === 0 ? (
                        <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-4">Nenhuma execução registrada.</TableCell></TableRow>
                      ) : execucoes.map(e => {
                        const at = atividades.find(a => a.id === e.atividade_id);
                        return (
                          <TableRow key={e.id}>
                            <TableCell>{e.data_execucao ? new Date(e.data_execucao).toLocaleDateString("pt-BR") : "-"}</TableCell>
                            <TableCell>{at?.descricao || "-"}</TableCell>
                            <TableCell>{e.responsavel || "-"}</TableCell>
                            <TableCell><Badge>{e.percentual_conformidade}%</Badge></TableCell>
                            <TableCell className="text-right whitespace-nowrap">{(e.itens ?? []).length > 0 ? brl(Number(e.valor_total) || 0) : "-"}</TableCell>
                            <TableCell>{e.os_numero ? `OS ${e.os_numero}` : "-"}</TableCell>
                            <TableCell className="text-xs max-w-xs truncate">{e.observacoes || "-"}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de execução */}
      <Dialog open={!!execAtividade} onOpenChange={(o) => !o && setExecAtividade(null)}>
        <DialogContent className={itensExec.length > 0 ? "max-w-4xl max-h-[90vh] overflow-y-auto" : undefined}>
          <DialogHeader>
            <DialogTitle>Registrar Execução</DialogTitle>
          </DialogHeader>
          {execAtividade && (
            <div className="space-y-3">
              <p className="text-sm"><strong>Atividade:</strong> {execAtividade.descricao}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Data Execução</Label>
                  <Input type="date" value={execForm.data_execucao} onChange={e => setExecForm(p => ({ ...p, data_execucao: e.target.value }))} />
                </div>
                <div>
                  <Label>Conformidade (%)</Label>
                  <Input type="number" min={0} max={100} value={execForm.percentual_conformidade}
                    onChange={e => setExecForm(p => ({ ...p, percentual_conformidade: Number(e.target.value) }))} />
                </div>
              </div>
              <div>
                <Label>Responsável pela execução</Label>
                <BuscaSelect value={execForm.responsavel} onValueChange={v => setExecForm(p => ({ ...p, responsavel: v }))}
                  options={responsaveisExec} disabled={responsaveisExec.length === 0}
                  placeholder={responsaveisExec.length ? "Selecione o funcionário" : semFuncionarios}
                  placeholderBusca="Digite o nome..." />
              </div>
              <div>
                <Label>Observações</Label>
                <Textarea rows={2} value={execForm.observacoes} onChange={e => setExecForm(p => ({ ...p, observacoes: e.target.value }))} />
              </div>
              {itensExec.length > 0 && (
                <div className="space-y-2 rounded-md border p-3">
                  <Label>Quantidades executadas</Label>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Un.</TableHead>
                        <TableHead className="text-right">Vl. Unit.</TableHead><TableHead className="text-right">Prevista</TableHead>
                        <TableHead className="w-[110px]">Executada</TableHead><TableHead className="text-right">Vl. Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itensExec.map(i => (
                        <TableRow key={i.id}>
                          <TableCell className="font-mono text-xs">{i.codigo}</TableCell>
                          <TableCell className="text-xs">{i.descricao}</TableCell>
                          <TableCell className="text-xs">{i.unidade}</TableCell>
                          <TableCell className="text-right text-xs whitespace-nowrap">{brl(i.valorUnitario)}</TableCell>
                          <TableCell className="text-right text-xs">{i.quantidade.toLocaleString("pt-BR")}</TableCell>
                          <TableCell>
                            <Input inputMode="decimal" className="h-8 text-xs" value={execQtds[i.id] ?? ""}
                              aria-label={`Quantidade executada de ${i.codigo}`}
                              onChange={e => setExecQtds(p => ({ ...p, [i.id]: e.target.value }))} />
                          </TableCell>
                          <TableCell className="text-right text-xs whitespace-nowrap">{brl(valorItem(i.valorUnitario, i.quantidadeExecutada))}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <ResumoValores resumo={resumoExec} />
                </div>
              )}
              {temOsAberta(execAtividade) ? (
                <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  Esta execução conclui a <strong>OS {execAtividade.os_numero}</strong>, com as quantidades executadas acima.
                </p>
              ) : podeGerarOs && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={execForm.gerar_os}
                    onChange={e => setExecForm(p => ({ ...p, gerar_os: e.target.checked }))} />
                  Gerar Ordem de Serviço Preventiva já executada
                </label>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setExecAtividade(null)}>Cancelar</Button>
            <Button onClick={registrarExecucao}>Registrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function PlanoManutencaoPage() {
  return (
    <OrdensServicoProvider>
      <OrcamentosProvider>
        <PlanoManutencaoContent />
      </OrcamentosProvider>
    </OrdensServicoProvider>
  );
}
