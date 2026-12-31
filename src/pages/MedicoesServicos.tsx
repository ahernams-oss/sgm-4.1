import { useState, useEffect, useCallback } from "react";
import BuscaSelect from "@/components/BuscaSelect";
import BookRelatoriosDialog from "@/components/BookRelatoriosDialog";
import { GRUPOS_BOOK_MEDICAO, montarRelatorioBookMedicao, type MedBook, type TipoBookMedicao } from "@/lib/bookMedicoes";
import { DoubleConfirmDelete, useDoubleConfirmDelete } from "@/components/DoubleConfirmDelete";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import { format } from "date-fns";
import { Plus, Ruler, Trash2, Edit, Eye, X, ChevronDown, ChevronUp, CalendarIcon, FileText, Download, Search, Filter, DownloadCloud, BookOpen, Check } from "lucide-react";
import { downloadPdfMedicoes } from "@/lib/gerarPdfMedicoes";
import { downloadExcelMedicoes } from "@/lib/gerarExcelMedicoes";
import { downloadPdfHistoricoMedicao } from "@/lib/gerarPdfHistoricoMedicao";
import { downloadExcelHistoricoMedicao } from "@/lib/gerarExcelHistoricoMedicao";
import { downloadExcelPagamento } from "@/lib/gerarExcelPagamento";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { useMedicoes, MedicaoServico, ItemServico, LancamentoMedicao } from "@/contexts/MedicoesContext";
import { supabase } from "@/integrations/supabase/client";
import { Paperclip, Upload } from "lucide-react";
import { useClientes } from "@/contexts/ClientesContext";
import { usePedidoCompra } from "@/contexts/PedidoCompraContext";
import { useRequisicaoCompras } from "@/contexts/RequisicaoComprasContext";
import { useMateriaisServicos } from "@/contexts/MateriaisServicosContext";
import { usePermissao } from "@/hooks/usePermissao";
import { ContratosTerceirosProvider, useContratosTerceiros } from "@/contexts/ContratosTerceirosContext";
import { formatNumeroAno } from "@/lib/formatNumero";
import { useAuth } from "@/contexts/AuthContext";
import { useUsuarios } from "@/contexts/UsuariosContext";
import { useCargos } from "@/contexts/CargosContext";
import { enviarWhatsApp } from "@/lib/whatsapp";
import { LANC_AGUARDANDO, LANC_APROVADO, LANC_REPROVADO, PERMISSAO_APROVAR_MEDICAO, aguardaAprovacao, decidirLancamento, mensagemMedicaoLancada, telefonesDiretoresGerais, totaisMedicao, valorComprometido } from "@/lib/aprovacaoMedicao";
import { exibirData } from "@/lib/exibirData";

const emptyItem = (): ItemServico => ({
  id: crypto.randomUUID(),
  descricao: "",
  unidade: "un",
  quantidade_contratada: 0,
  valor_unitario: 0,
  valor_total_contratado: 0,
});

const MedicoesServicos = () => {
  const { medicoes, loading, addMedicao, updateMedicao, deleteMedicao } = useMedicoes();
  const { clientes } = useClientes();
  const { empresa } = useEmpresa();
  const { pedidos } = usePedidoCompra();
  const { requisicoes } = useRequisicaoCompras();
  const { materiais } = useMateriaisServicos();
  const { toast } = useToast();
  const { tem } = usePermissao();
  const { contratos: contratosTerceiros } = useContratosTerceiros();
  const podeExcluir = tem("medicoes.excluir");
  const podeAprovar = tem(PERMISSAO_APROVAR_MEDICAO);
  const { usuarioLogado } = useAuth();
  const { usuarios } = useUsuarios();
  const { cargos } = useCargos();
  const [reprovando, setReprovando] = useState<{ lancId: string; motivo: string } | null>(null);
  const [decidindo, setDecidindo] = useState(false);

  const { deleteId, requestDelete, cancelDelete } = useDoubleConfirmDelete();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Filter pedidos that contain only services (not materials)
  // Also exclude OCs already used in another medição (unless editing that same medição)
  const ocsJaUtilizadas = new Set(
    medicoes
      .filter(m => (m as any).ordem_compra_id && m.id !== editId)
      .map(m => (m as any).ordem_compra_id as string)
  );
  const pedidosServico = pedidos.filter(p => {
    if (p.status === "Cancelado") return false;
    if (ocsJaUtilizadas.has(p.id)) return false;
    const req = requisicoes.find(r => r.id === p.requisicaoId);
    if (!req) return false;
    const materialIds = req.itens.map(i => i.materialId);
    const tiposItems = materialIds.map(mid => materiais.find(m => m.id === mid)?.tipo);
    return tiposItems.length > 0 && tiposItems.every(t => t === "Serviço");
  });
  // Opções da busca de OC: mais recente primeiro, com cliente e valor para localizar pela digitação.
  const opcoesOc = pedidosServico
    .slice()
    .sort((a, b) => b.numero - a.numero)
    .map(p => {
      const cliente = requisicoes.find(r => r.id === p.requisicaoId)?.centroCustoNome || "";
      const valor = p.valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      return {
        id: p.id,
        descricao: [`OC #${p.numero}`, p.fornecedorNome, cliente, valor].filter(Boolean).join(" — "),
        textoBusca: `${p.numero} oc${p.numero} oc ${p.numero} rcs ${p.requisicaoNumero} ${p.fornecedorNome} ${cliente} ${valor} ${p.valorTotal.toFixed(2)}`,
      };
    });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showLancamento, setShowLancamento] = useState(false);
  const [pageMed, setPageMed] = useState(1);
  const [pageSizeMed, setPageSizeMed] = useState(7);

  // Filter state
  const [filterBusca, setFilterBusca] = useState("");
  const [filterStatus, setFilterStatus] = useState("todos");
  const [filterCliente, setFilterCliente] = useState("todos");
  const [filterFornecedor, setFilterFornecedor] = useState("todos");

  // Form state
  const [clienteId, setClienteId] = useState("");
  const [clienteNome, setClienteNome] = useState("");
  const [contrato, setContrato] = useState("");
  const [descricao, setDescricao] = useState("");
  const [itens, setItens] = useState<ItemServico[]>([emptyItem()]);
  const [observacoes, setObservacoes] = useState("");
  const [anexos, setAnexos] = useState<{ nome: string; path: string; tamanho: number }[]>([]);
  const [uploadingAnexo, setUploadingAnexo] = useState(false);

  const baixarAnexo = async (a: { nome: string; path: string }) => {
    try {
      const { data, error } = await supabase.storage.from("medicoes-anexos").createSignedUrl(a.path, 60);
      if (error || !data?.signedUrl) throw error;
      const res = await fetch(data.signedUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = a.nome;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      toast({ title: "Erro ao baixar anexo", variant: "destructive" });
    }
  };
  const [fornecedorId, setFornecedorId] = useState("");
  const [fornecedorNome, setFornecedorNome] = useState("");
  const [dataPagamento, setDataPagamento] = useState<Date | undefined>(undefined);
  const [ordemCompraId, setOrdemCompraId] = useState("");
  const [ordemCompraNumero, setOrdemCompraNumero] = useState(0);
  const [valorLasant, setValorLasant] = useState(0);
  const [valorEmpreiteiro, setValorEmpreiteiro] = useState(0);

  // Auto-preenche o nº do contrato vinculado ao fornecedor (e cliente, se houver)
  useEffect(() => {
    if (!fornecedorId) return;
    const ct = contratosTerceiros.find(c =>
      c.fornecedor_id === fornecedorId &&
      (!clienteId || !c.cliente_id || c.cliente_id === clienteId)
    );
    if (ct?.numero) setContrato(formatNumeroAno(ct.numero, ct.created_at));
  }, [fornecedorId, clienteId, contratosTerceiros]);

  // Lançamento state
  const [lancTipo, setLancTipo] = useState<"percentual" | "valor">("percentual");
  const [lancItens, setLancItens] = useState<{ item_id: string; descricao: string; percentual: number; valor: number; quantidade: number }[]>([]);
  const [lancObs, setLancObs] = useState("");
  const [lancDataPagamento, setLancDataPagamento] = useState<Date | undefined>(undefined);

  const resetForm = () => {
    setClienteId("");
    setClienteNome("");
    setFornecedorId("");
    setFornecedorNome("");
    setDataPagamento(undefined);
    setOrdemCompraId("");
    setOrdemCompraNumero(0);
    setContrato("");
    setDescricao("");
    setItens([emptyItem()]);
    setObservacoes("");
    setAnexos([]);
    setValorLasant(0);
    setValorEmpreiteiro(0);
    setEditId(null);
  };

  const handleOpenForm = (m?: MedicaoServico) => {
    if (m) {
      setEditId(m.id);
      setClienteId(m.cliente_id);
      setClienteNome(m.cliente_nome);
      setFornecedorId((m as any).fornecedor_id || "");
      setFornecedorNome((m as any).fornecedor_nome || "");
      setDataPagamento((m as any).data_pagamento ? new Date((m as any).data_pagamento) : undefined);
      setOrdemCompraId((m as any).ordem_compra_id || "");
      setOrdemCompraNumero((m as any).ordem_compra_numero || 0);
      setContrato(m.contrato);
      setDescricao(m.descricao);
      setItens(m.itens.length > 0 ? m.itens : [emptyItem()]);
      setObservacoes(m.observacoes);
      setAnexos(((m as any).anexos as any[]) || []);
      setValorLasant((m as any).valor_lasant || 0);
      setValorEmpreiteiro((m as any).valor_empreiteiro || 0);
    } else {
      resetForm();
    }
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!ordemCompraId) {
      toast({ title: "Selecione a Ordem de Compra de Serviço", variant: "destructive" });
      return;
    }
    if (!descricao.trim()) {
      toast({ title: "Preencha a descrição da obra/serviço", variant: "destructive" });
      return;
    }
    const valorTotal = itens.reduce((s, i) => s + (i.quantidade_contratada * i.valor_unitario), 0);
    const itensCalc = itens.map(i => ({ ...i, valor_total_contratado: i.quantidade_contratada * i.valor_unitario }));

    const payload: any = {
      cliente_id: clienteId,
      cliente_nome: clienteNome,
      fornecedor_id: fornecedorId,
      fornecedor_nome: fornecedorNome,
      data_pagamento: dataPagamento ? format(dataPagamento, "yyyy-MM-dd") : null,
      ordem_compra_id: ordemCompraId,
      ordem_compra_numero: ordemCompraNumero,
      contrato,
      descricao,
      itens: itensCalc,
      valor_total_contratado: valorTotal,
      valor_lasant: valorLasant,
      valor_empreiteiro: valorEmpreiteiro,
      observacoes,
      anexos,
    };
    if (editId) {
      await updateMedicao(editId, payload);
      toast({ title: "Medição atualizada com sucesso" });
    } else {
      payload.status = "Em Andamento";
      payload.valor_total_medido = 0;
      payload.percentual_medido = 0;
      payload.medicoes = [];
      // numero = 0 → o banco atribui o próximo número considerando todas as medições.
      payload.numero = 0;
      // Gravação recusada: o erro já foi exibido; mantém o formulário para nova tentativa.
      if (!(await addMedicao(payload))) return;
      toast({ title: "Medição criada com sucesso" });
    }
    setShowForm(false);
    resetForm();
  };

  const handleDelete = async (id: string) => {
    if (!podeExcluir) {
      toast({ title: "Você não possui permissão para excluir medições.", variant: "destructive" });
      return;
    }
    await deleteMedicao(id);
    toast({ title: "Medição excluída" });
  };
  const handleConfirmDelete = () => { if (deleteId) handleDelete(deleteId); };

  // Item management
  const updateItem = (idx: number, field: keyof ItemServico, value: any) => {
    const copy = [...itens];
    (copy[idx] as any)[field] = value;
    setItens(copy);
  };

  const addItem = () => setItens([...itens, emptyItem()]);
  const removeItem = (idx: number) => setItens(itens.filter((_, i) => i !== idx));

  // Lançamento de medição
  const openLancamento = (m: MedicaoServico) => {
    setDetailId(m.id);
    setLancTipo("percentual");
    setLancItens(m.itens.map(i => ({
      item_id: i.id,
      descricao: i.descricao,
      percentual: 0,
      valor: 0,
      quantidade: 0,
    })));
    setLancObs("");
    setLancDataPagamento((m as any).data_pagamento ? new Date((m as any).data_pagamento) : undefined);
    setShowLancamento(true);
  };

  const saveLancamento = async () => {
    const med = medicoes.find(m => m.id === detailId);
    if (!med) return;

    const numMedicao = (med.medicoes?.length || 0) + 1;
    const today = new Date().toISOString().split("T")[0];

    const lancItensCalc = lancItens.map(li => {
      const item = med.itens.find(i => i.id === li.item_id);
      if (!item) return li;
      if (lancTipo === "percentual") {
        return { ...li, valor: (li.percentual / 100) * item.valor_total_contratado };
      }
      return { ...li, percentual: item.valor_total_contratado > 0 ? (li.valor / item.valor_total_contratado) * 100 : 0 };
    });

    const valorLanc = lancItensCalc.reduce((s, li) => s + li.valor, 0);
    if (!(valorLanc > 0)) {
      toast({ title: "Informe o percentual ou o valor a medir", variant: "destructive" });
      return;
    }
    // Lançamentos que ainda aguardam aprovação também ocupam o saldo do contrato.
    if (valorComprometido(med.medicoes || []) + valorLanc > med.valor_total_contratado + 0.005) {
      toast({ title: "Erro: A medição ultrapassaria 100% do valor contratado", description: "Lançamentos aguardando aprovação também contam para o limite.", variant: "destructive" });
      return;
    }

    const percentualLanc = med.valor_total_contratado > 0 ? (valorLanc / med.valor_total_contratado) * 100 : 0;
    const novasMedicoes: LancamentoMedicao[] = [
      ...(med.medicoes || []),
      {
        id: crypto.randomUUID(),
        numero: numMedicao,
        data: today,
        tipo: lancTipo,
        itens: lancItensCalc,
        valor_total: valorLanc,
        percentual_total: percentualLanc,
        // Só entra no valor medido depois de aprovado por quem tem a permissão.
        status: LANC_AGUARDANDO,
        observacao: lancObs,
        lancado_por: usuarioLogado?.nome || "",
      },
    ];

    const ok = await updateMedicao(med.id, {
      medicoes: novasMedicoes,
      data_pagamento: lancDataPagamento ? format(lancDataPagamento, "yyyy-MM-dd") : null,
    } as any);
    if (!ok) return;

    toast({ title: `Medição #${numMedicao} lançada`, description: "Aguardando aprovação." });
    setShowLancamento(false);

    // Aviso ao grupo de WhatsApp do cliente; a falha do aviso não desfaz o lançamento.
    const cliente = clientes.find(c => c.id === med.cliente_id);
    const grupo = (cliente?.grupoWhatsapp || "").trim();
    const diretores = telefonesDiretoresGerais(usuarios, cargos);
    if (!grupo) {
      toast({ title: "Grupo do cliente não avisado", description: "O cliente não tem o Código do Grupo de WhatsApp (JID) cadastrado." });
    }
    if (grupo || diretores.length) {
      const mensagem = mensagemMedicaoLancada({
        cliente: med.cliente_nome,
        numeroMedicao: med.numero,
        numeroLancamento: numMedicao,
        descricao: med.descricao,
        contrato: med.contrato,
        ordemCompra: (med as any).ordem_compra_numero,
        fornecedor: (med as any).fornecedor_nome,
        valor: valorLanc,
        percentual: percentualLanc,
        lancadoPor: usuarioLogado?.nome,
        observacao: lancObs,
      });
      // Um destino por vez, em segundo plano: cada envio respeita o intervalo do WhatsApp.
      void (async () => {
        if (grupo) {
          const r = await enviarWhatsApp(grupo, mensagem);
          if (r.success) toast({ title: "Grupo do cliente avisado pelo WhatsApp" });
          else toast({ title: "Medição lançada, mas o aviso ao grupo do cliente não foi enviado", variant: "destructive" });
        }
        let falhas = 0;
        for (const telefone of diretores) {
          const r = await enviarWhatsApp(telefone, mensagem);
          if (!r.success) falhas++;
        }
        if (diretores.length && !falhas) toast({ title: "Diretoria Geral avisada pelo WhatsApp" });
        else if (falhas) toast({ title: `Aviso à Diretoria Geral não enviado para ${falhas} de ${diretores.length} destinatário(s)`, variant: "destructive" });
      })();
    }
  };

  const decidir = async (med: MedicaoServico, lancId: string, decisao: "aprovar" | "reprovar", motivo = "") => {
    if (!podeAprovar || decidindo) return;
    const novas = decidirLancamento(med.medicoes || [], lancId, {
      decisao, por: usuarioLogado?.nome || "", em: new Date().toISOString(), motivo,
    });
    if (!novas) {
      toast({ title: "Este lançamento não está mais aguardando aprovação", variant: "destructive" });
      return;
    }
    setDecidindo(true);
    try {
      const ok = await updateMedicao(med.id, { medicoes: novas, ...totaisMedicao(med.valor_total_contratado, novas) });
      if (!ok) return;
      toast({ title: decisao === "aprovar" ? "Lançamento aprovado" : "Lançamento reprovado" });
      setReprovando(null);
    } finally {
      setDecidindo(false);
    }
  };

  const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const fmtPerc = (v: number) => `${v.toFixed(2)}%`;

  // Filtered list
  const medicoesFiltradas = medicoes.filter(m => {
    const busca = filterBusca.toLowerCase();
    if (busca && !m.descricao.toLowerCase().includes(busca) && !m.cliente_nome.toLowerCase().includes(busca) && !m.contrato.toLowerCase().includes(busca) && !String(m.numero).includes(busca)) return false;
    if (filterStatus !== "todos" && m.status !== filterStatus) return false;
    if (filterCliente !== "todos" && m.cliente_id !== filterCliente) return false;
    if (filterFornecedor !== "todos" && (m as any).fornecedor_id !== filterFornecedor) return false;
    return true;
  });

  const statusOptions = [...new Set(medicoes.map(m => m.status))];
  const clientesMedicao = [...new Map(medicoes.filter(m => m.cliente_id).map(m => [m.cliente_id, m.cliente_nome])).entries()];
  const fornecedoresMedicao = [...new Map(medicoes.filter(m => (m as any).fornecedor_id).map(m => [(m as any).fornecedor_id, (m as any).fornecedor_nome])).entries()];

  const hasActiveFilters = filterBusca || filterStatus !== "todos" || filterCliente !== "todos" || filterFornecedor !== "todos";
  const clearFilters = () => { setFilterBusca(""); setFilterStatus("todos"); setFilterCliente("todos"); setFilterFornecedor("todos"); setPageMed(1); };

  // Book de relatórios: usa as medições filtradas na tela.
  const [bookOpen, setBookOpen] = useState(false);
  const chaveBook = medicoesFiltradas.map(m => m.id).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const montarBook = useCallback((tipo: TipoBookMedicao) => montarRelatorioBookMedicao(tipo, medicoesFiltradas as MedBook[]), [chaveBook, medicoes]);
  const filtrosBook = [
    filterBusca && `Busca: ${filterBusca}`,
    filterStatus !== "todos" && `Status: ${filterStatus}`,
    filterCliente !== "todos" && `Cliente: ${clientesMedicao.find(([id]) => id === filterCliente)?.[1] ?? ""}`,
    filterFornecedor !== "todos" && `Fornecedor: ${fornecedoresMedicao.find(([id]) => id === filterFornecedor)?.[1] ?? ""}`,
  ].filter(Boolean).join(" · ") || "Todas as medições";

  const detailMedicao = medicoes.find(m => m.id === detailId);

  const statusColor = (s: string) => {
    if (s === "Concluída") return "default";
    if (s === "Em Andamento") return "secondary";
    return "outline";
  };

  return (
    <div className="bg-background">
      <div className="container max-w-full mx-auto px-4 py-8">
        <div className="mb-8 animate-fade-up flex items-end justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary mb-1">
              <Ruler className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wider">Engenharia</span>
            </div>
            <h1 className="text-xl font-bold text-foreground mb-1">Medição de Serviços de Obras</h1>
            <p className="text-sm text-muted-foreground max-w-lg">
              Controle e libere medições de serviços por percentual ou valor.
            </p>
          </div>
          {!showForm && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setBookOpen(true)}>
                <BookOpen className="mr-1 h-4 w-4" /> Book de Relatórios
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadPdfMedicoes(medicoes)}>
                <FileText className="mr-1 h-4 w-4" /> PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadExcelMedicoes(medicoes)}>
                <Download className="mr-1 h-4 w-4" /> Excel
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadExcelPagamento(medicoesFiltradas, clientes.filter(c => c.tipo === "Fornecedor"), empresa)}>
                <Download className="mr-1 h-4 w-4" /> Pagamento
              </Button>
              <Button onClick={() => handleOpenForm()} className="gap-2">
                <Plus className="h-4 w-4" />
                Nova Medição
              </Button>
            </div>
          )}
        </div>

        {/* Form */}
        {showForm && (
          <Card className="mb-8">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">{editId ? "Editar Medição" : "Nova Medição"}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => { setShowForm(false); resetForm(); }}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Ordem de Compra (Serviço) *</Label>
                  <BuscaSelect label="Ordem de Compra (Serviço)" placeholder="Selecione a OC" placeholderBusca="Digite o nº da OC, fornecedor, cliente ou valor..." value={ordemCompraId} options={opcoesOc} onValueChange={(v) => {
                    setOrdemCompraId(v);
                    const oc = pedidosServico.find(p => p.id === v);
                    if (oc) {
                      setOrdemCompraNumero(oc.numero);
                      setFornecedorId(oc.fornecedorId);
                      setFornecedorNome(oc.fornecedorNome);
                      // Auto-fill cliente from requisição vinculada
                      const req = requisicoes.find(r => r.id === oc.requisicaoId);
                      let cliId = "";
                      if (req) {
                        cliId = req.centroCusto;
                        setClienteId(req.centroCusto);
                        setClienteNome(req.centroCustoNome);
                      }
                      // Auto-fill contrato vinculado (contratos_terceiros) por fornecedor + cliente
                      const ct = contratosTerceiros.find(c =>
                        c.fornecedor_id === oc.fornecedorId &&
                        (!cliId || !c.cliente_id || c.cliente_id === cliId)
                      );
                      if (ct?.numero) setContrato(formatNumeroAno(ct.numero, ct.created_at));
                      const ocItens: ItemServico[] = oc.itens.map(i => ({
                        id: crypto.randomUUID(),
                        descricao: i.descricao,
                        unidade: i.unidadeMedida,
                        quantidade_contratada: i.quantidade,
                        valor_unitario: i.precoUnitario,
                        valor_total_contratado: i.valorTotal,
                      }));
                       setItens(ocItens.length > 0 ? ocItens : [emptyItem()]);
                       setValorEmpreiteiro(Number(oc.valorTotal) || 0);
                     }
                  }} />
                </div>
                <div className="space-y-2">
                  <Label>Contrato</Label>
                  <Input value={contrato} onChange={e => setContrato(e.target.value)} placeholder="Nº do contrato" />
                </div>
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Descrição do serviço" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Cliente / Obra</Label>
                  {ordemCompraId ? (
                    <Input value={clienteNome} disabled className="bg-muted" />
                  ) : (
                    <Select value={clienteId} onValueChange={(v) => {
                      setClienteId(v);
                      const c = clientes.find(c => c.id === v);
                      setClienteNome(c?.nome || "");
                    }}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {clientes.filter(c => c.tipo === "Cliente").map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Fornecedor</Label>
                  {ordemCompraId ? (
                    <Input value={fornecedorNome} disabled className="bg-muted" />
                  ) : (
                    <Select value={fornecedorId} onValueChange={(v) => {
                      setFornecedorId(v);
                      const f = clientes.find(c => c.id === v);
                      setFornecedorNome(f?.nome || "");
                    }}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {clientes.filter(c => c.tipo === "Fornecedor").map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Valor Lasant</Label>
                  <Input type="number" min="0" step="0.01" value={valorLasant || ""} onChange={e => setValorLasant(Number(e.target.value))} placeholder="0,00" />
                </div>
                <div className="space-y-2">
                  <Label>Valor Empreiteiro</Label>
                  {ordemCompraId ? (
                    <Input value={fmt(valorEmpreiteiro)} disabled className="bg-muted" />
                  ) : (
                    <Input type="number" min="0" step="0.01" value={valorEmpreiteiro || ""} onChange={e => setValorEmpreiteiro(Number(e.target.value))} placeholder="0,00" />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Diferença</Label>
                  <Input value={fmt(valorLasant - valorEmpreiteiro)} disabled className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>BDI (%)</Label>
                  <Input value={valorEmpreiteiro > 0 ? `${(((valorLasant - valorEmpreiteiro) / valorEmpreiteiro) * 100).toFixed(2)}%` : "0.00%"} disabled className="bg-muted" />
                </div>
              </div>

              {/* Itens de serviço */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <Label className="text-sm font-semibold">Itens de Serviço</Label>
                  {!ordemCompraId && (
                    <Button type="button" variant="outline" size="sm" onClick={addItem}>
                      <Plus className="h-3 w-3 mr-1" /> Adicionar Item
                    </Button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[200px]">Descrição</TableHead>
                        <TableHead>Unidade</TableHead>
                        <TableHead>Qtd. Contratada</TableHead>
                        <TableHead>Valor Unitário</TableHead>
                        <TableHead>Valor Total</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itens.map((item, idx) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Input value={item.descricao} onChange={e => updateItem(idx, "descricao", e.target.value)} disabled={!!ordemCompraId} className={ordemCompraId ? "bg-muted" : ""} />
                          </TableCell>
                          <TableCell>
                            <Input className={cn("w-20", ordemCompraId && "bg-muted")} value={item.unidade} onChange={e => updateItem(idx, "unidade", e.target.value)} disabled={!!ordemCompraId} />
                          </TableCell>
                          <TableCell>
                            <Input type="number" className={cn("w-28", ordemCompraId && "bg-muted")} value={item.quantidade_contratada} onChange={e => updateItem(idx, "quantidade_contratada", Number(e.target.value))} disabled={!!ordemCompraId} />
                          </TableCell>
                          <TableCell>
                            <Input type="number" className={cn("w-28", ordemCompraId && "bg-muted")} value={item.valor_unitario} onChange={e => updateItem(idx, "valor_unitario", Number(e.target.value))} disabled={!!ordemCompraId} />
                          </TableCell>
                          <TableCell className="font-medium">
                            {fmt(item.quantidade_contratada * item.valor_unitario)}
                          </TableCell>
                          <TableCell>
                            {!ordemCompraId && itens.length > 1 && (
                              <Button variant="ghost" size="icon" onClick={() => removeItem(idx)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} />
              </div>

              <div className="space-y-2">
                <Label>Anexos</Label>
                <div className="border rounded-md p-3 space-y-2">
                  {anexos.length === 0 && (
                    <p className="text-xs text-muted-foreground">Nenhum anexo. Tamanho máximo: 10MB por arquivo.</p>
                  )}
                  {anexos.map((a, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 text-sm bg-muted/30 rounded px-2 py-1">
                      <button
                        type="button"
                        onClick={async () => {
                          const { data } = await supabase.storage.from("medicoes-anexos").createSignedUrl(a.path, 60);
                          if (data?.signedUrl) window.open(data.signedUrl, "_blank");
                        }}
                        className="text-primary hover:underline flex items-center gap-2 truncate"
                        title={a.nome}
                      >
                        <Paperclip className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{a.nome}</span>
                        <span className="text-xs text-muted-foreground shrink-0">
                          ({(a.tamanho / 1024).toFixed(0)} KB)
                        </span>
                      </button>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          title="Baixar"
                          onClick={() => baixarAnexo(a)}
                        >
                          <DownloadCloud className="h-3.5 w-3.5 text-primary" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={async () => {
                            await supabase.storage.from("medicoes-anexos").remove([a.path]);
                            setAnexos((prev) => prev.filter((_, idx) => idx !== i));
                            toast({ title: "Anexo removido" });
                          }}
                        >
                          <X className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-primary hover:underline">
                    <Upload className="h-4 w-4" />
                    <span>{uploadingAnexo ? "Enviando..." : "Anexar arquivo"}</span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploadingAnexo}
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 10 * 1024 * 1024) {
                          toast({ title: "Arquivo muito grande (máx. 10MB)", variant: "destructive" });
                          e.target.value = "";
                          return;
                        }
                        setUploadingAnexo(true);
                        try {
                          const path = `medicao/${editId || "novo"}/${Date.now()}_${file.name}`;
                          const { error } = await supabase.storage.from("medicoes-anexos").upload(path, file);
                          if (error) { toast({ title: "Erro ao enviar arquivo", variant: "destructive" }); return; }
                          setAnexos((prev) => [...prev, { nome: file.name, path, tamanho: file.size }]);
                          toast({ title: "Anexo enviado" });
                        } finally {
                          setUploadingAnexo(false);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>
              </div>


              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>Cancelar</Button>
                <Button onClick={handleSave}>{editId ? "Salvar Alterações" : "Criar Medição"}</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        {!showForm && (
          <Card className="mb-4">
            <CardContent className="pt-4 pb-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[200px] max-w-xs">
                  <Label className="text-xs mb-1 block">Busca</Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Nº, descrição, cliente, contrato..."
                      value={filterBusca}
                      onChange={e => { setFilterBusca(e.target.value); setPageMed(1); }}
                      className="pl-9 h-9"
                    />
                  </div>
                </div>
                <div className="min-w-[140px]">
                  <Label className="text-xs mb-1 block">Status</Label>
                  <Select value={filterStatus} onValueChange={v => { setFilterStatus(v); setPageMed(1); }}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {statusOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-[160px]">
                  <Label className="text-xs mb-1 block">Cliente</Label>
                  <Select value={filterCliente} onValueChange={v => { setFilterCliente(v); setPageMed(1); }}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {clientesMedicao.map(([id, nome]) => <SelectItem key={id} value={id}>{nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-[160px]">
                  <Label className="text-xs mb-1 block">Fornecedor</Label>
                  <Select value={filterFornecedor} onValueChange={v => { setFilterFornecedor(v); setPageMed(1); }}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {fornecedoresMedicao.map(([id, nome]) => <SelectItem key={id} value={id}>{nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 text-xs">
                    <X className="h-3 w-3 mr-1" /> Limpar
                  </Button>
                )}
                <span className="text-xs text-muted-foreground ml-auto">
                  {medicoesFiltradas.length} de {medicoes.length} resultado(s)
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Grid */}
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : medicoesFiltradas.length === 0 ? (
          <p className="text-sm text-muted-foreground">{medicoes.length === 0 ? "Nenhuma medição cadastrada." : "Nenhum resultado encontrado para os filtros aplicados."}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead>
                  <TableHead>OC</TableHead>
                  <TableHead>Cliente / Obra</TableHead>
                  <TableHead>Contrato</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor Contratado</TableHead>
                  <TableHead className="text-right">Valor Medido</TableHead>
                  <TableHead className="text-right">% Medido</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginate(medicoesFiltradas, pageMed, pageSizeMed).paginated.map(m => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono">{m.numero}</TableCell>
                    <TableCell className="font-mono">{(m as any).ordem_compra_numero || "—"}</TableCell>
                    <TableCell>{m.cliente_nome}</TableCell>
                    <TableCell>{m.contrato}</TableCell>
                    <TableCell>{m.descricao}</TableCell>
                    <TableCell className="text-right">{fmt(m.valor_total_contratado)}</TableCell>
                    <TableCell className="text-right">{fmt(m.valor_total_medido)}</TableCell>
                    <TableCell className="text-right">{fmtPerc(m.percentual_medido)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={statusColor(m.status)}>{m.status}</Badge>
                        {m.medicoes.some(aguardaAprovacao) && (
                          <Badge variant="outline" className="border-amber-500 text-amber-700 dark:text-amber-400 whitespace-nowrap" title="Lançamentos aguardando aprovação">
                            {m.medicoes.filter(aguardaAprovacao).length} aguardando aprovação
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" title="Lançar Medição" onClick={() => openLancamento(m)}>
                          <Ruler className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Detalhes" onClick={() => { setDetailId(m.id); }}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Editar" onClick={() => handleOpenForm(m)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Excluir" onClick={() => requestDelete(m.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <PaginationControls
              currentPage={pageMed}
              totalItems={medicoesFiltradas.length}
              onPageChange={setPageMed}
              pageSize={pageSizeMed}
              onPageSizeChange={(s) => { setPageSizeMed(s); setPageMed(1); }}
            />
          </div>
        )}

        {/* Detail Dialog */}
        {detailMedicao && !showLancamento && (
          <Dialog open onOpenChange={() => setDetailId(null)}>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DialogTitle>Medição #{detailMedicao.numero} — {detailMedicao.descricao}</DialogTitle>
                  {(detailMedicao as any).fornecedor_nome && (
                    <p className="text-sm text-muted-foreground">Fornecedor: <span className="font-medium text-foreground">{(detailMedicao as any).fornecedor_nome}</span></p>
                  )}

                  <div className="flex gap-2 mr-6">
                    <Button variant="outline" size="sm" onClick={() => downloadPdfHistoricoMedicao(detailMedicao)}>
                      <FileText className="mr-1 h-4 w-4" /> PDF
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => downloadExcelHistoricoMedicao(detailMedicao)}>
                      <Download className="mr-1 h-4 w-4" /> Excel
                    </Button>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div><span className="text-muted-foreground">Cliente:</span> <strong>{detailMedicao.cliente_nome}</strong></div>
                  <div><span className="text-muted-foreground">Contrato:</span> <strong>{detailMedicao.contrato}</strong></div>
                  <div><span className="text-muted-foreground">Valor Contratado:</span> <strong>{fmt(detailMedicao.valor_total_contratado)}</strong></div>
                  <div><span className="text-muted-foreground">% Medido:</span> <strong>{fmtPerc(detailMedicao.percentual_medido)}</strong></div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-muted rounded-full h-3">
                  <div
                    className="bg-primary h-3 rounded-full transition-all"
                    style={{ width: `${Math.min(detailMedicao.percentual_medido, 100)}%` }}
                  />
                </div>

                <h3 className="font-semibold text-sm">Histórico de Medições</h3>
                {detailMedicao.medicoes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma medição lançada.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead className="text-right">%</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Anexos</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailMedicao.medicoes.map(l => (
                        <TableRow key={l.id} className={cn(aguardaAprovacao(l) && "text-destructive")}>
                          <TableCell>{l.numero}</TableCell>
                          <TableCell>{exibirData(l.data)}</TableCell>
                          <TableCell className="capitalize">{l.tipo}</TableCell>
                          <TableCell className="text-right">{fmt(l.valor_total)}</TableCell>
                          <TableCell className="text-right">{fmtPerc(l.percentual_total)}</TableCell>
                          <TableCell>
                            <div className="flex flex-col items-start gap-1">
                              <Badge
                                variant={l.status === LANC_REPROVADO ? "destructive" : "outline"}
                                className={cn("whitespace-nowrap", l.status === LANC_AGUARDANDO && "border-destructive text-destructive")}
                              >
                                {l.status}
                              </Badge>
                              {l.status === LANC_APROVADO && l.aprovado_por && (
                                <span className="text-xs text-muted-foreground">por {l.aprovado_por}</span>
                              )}
                              {l.status === LANC_REPROVADO && (
                                <span className="text-xs text-muted-foreground max-w-[180px]">
                                  {l.reprovado_por ? `por ${l.reprovado_por}` : ""}{l.motivo_reprovacao ? ` — ${l.motivo_reprovacao}` : ""}
                                </span>
                              )}
                              {aguardaAprovacao(l) && (podeAprovar ? (
                                <div className="flex gap-1">
                                  <Button size="sm" className="h-7 px-2" disabled={decidindo} onClick={() => decidir(detailMedicao, l.id, "aprovar")}>
                                    <Check className="mr-1 h-3 w-3" /> Aprovar
                                  </Button>
                                  <Button size="sm" variant="outline" className="h-7 px-2" disabled={decidindo} onClick={() => setReprovando({ lancId: l.id, motivo: "" })}>
                                    Reprovar
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">Depende de usuário com permissão</span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              {(l.anexos || []).map((a, i) => (
                                <div key={i} className="flex items-center gap-1 text-xs">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const { data } = await supabase.storage.from("medicoes-anexos").createSignedUrl(a.path, 60);
                                      if (data?.signedUrl) window.open(data.signedUrl, "_blank");
                                    }}
                                    className="text-primary hover:underline flex items-center gap-1 truncate max-w-[160px]"
                                    title={a.nome}
                                  >
                                    <Paperclip className="h-3 w-3" />
                                    <span className="truncate">{a.nome}</span>
                                  </button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5"
                                    title="Baixar"
                                    onClick={() => baixarAnexo(a)}
                                  >
                                    <DownloadCloud className="h-3 w-3 text-primary" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5"
                                    onClick={async () => {
                                      await supabase.storage.from("medicoes-anexos").remove([a.path]);
                                      const novas = detailMedicao.medicoes.map(m =>
                                        m.id === l.id ? { ...m, anexos: (m.anexos || []).filter((_, idx) => idx !== i) } : m
                                      );
                                      await updateMedicao(detailMedicao.id, { medicoes: novas });
                                      toast({ title: "Anexo removido" });
                                    }}
                                  >
                                    <X className="h-3 w-3 text-destructive" />
                                  </Button>
                                </div>
                              ))}
                              <label className="flex items-center gap-1 cursor-pointer text-xs text-primary hover:underline">
                                <Upload className="h-3 w-3" />
                                <span>Anexar</span>
                                <input
                                  type="file"
                                  className="hidden"
                                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    if (file.size > 10 * 1024 * 1024) { toast({ title: "Arquivo muito grande (máx. 10MB)", variant: "destructive" }); return; }
                                    const path = `${detailMedicao.id}/${l.id}/${Date.now()}_${file.name}`;
                                    const { error } = await supabase.storage.from("medicoes-anexos").upload(path, file);
                                    if (error) { toast({ title: "Erro ao enviar arquivo", variant: "destructive" }); return; }
                                    const novas = detailMedicao.medicoes.map(m =>
                                      m.id === l.id
                                        ? { ...m, anexos: [...(m.anexos || []), { nome: file.name, path, tamanho: file.size }] }
                                        : m
                                    );
                                    await updateMedicao(detailMedicao.id, { medicoes: novas });
                                    toast({ title: "Anexo enviado" });
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Reprovação do lançamento */}
        {reprovando && detailMedicao && (
          <Dialog open onOpenChange={() => setReprovando(null)}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Reprovar lançamento</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Motivo da reprovação</Label>
                  <Textarea rows={3} value={reprovando.motivo} onChange={e => setReprovando({ ...reprovando, motivo: e.target.value })} />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setReprovando(null)}>Cancelar</Button>
                  <Button
                    variant="destructive"
                    disabled={decidindo || !reprovando.motivo.trim()}
                    onClick={() => decidir(detailMedicao, reprovando.lancId, "reprovar", reprovando.motivo)}
                  >
                    Reprovar
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Lançamento Dialog */}
        {showLancamento && detailMedicao && (
          <Dialog open onOpenChange={() => setShowLancamento(false)}>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Lançar Medição — {detailMedicao.descricao}</DialogTitle>
                {(detailMedicao as any).fornecedor_nome && (
                  <p className="text-sm text-muted-foreground">Fornecedor: <span className="font-medium text-foreground">{(detailMedicao as any).fornecedor_nome}</span></p>
                )}

              </DialogHeader>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <Label>Tipo de Lançamento:</Label>
                  <Select value={lancTipo} onValueChange={(v: any) => setLancTipo(v)}>
                    <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentual">Percentual</SelectItem>
                      <SelectItem value="valor">Valor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Contratado</TableHead>
                      {lancTipo === "percentual" ? (
                        <TableHead className="text-right">% a Medir</TableHead>
                      ) : (
                        <TableHead className="text-right">Valor a Medir</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lancItens.map((li, idx) => {
                      const item = detailMedicao.itens.find(i => i.id === li.item_id);
                      return (
                        <TableRow key={li.item_id}>
                          <TableCell>{li.descricao}</TableCell>
                          <TableCell className="text-right">{item ? fmt(item.valor_total_contratado) : "-"}</TableCell>
                          <TableCell className="text-right">
                            {lancTipo === "percentual" ? (
                              <Input
                                type="number"
                                className="w-24 ml-auto"
                                value={li.percentual}
                                onChange={e => {
                                  const copy = [...lancItens];
                                  copy[idx].percentual = Number(e.target.value);
                                  if (item) copy[idx].valor = (Number(e.target.value) / 100) * item.valor_total_contratado;
                                  setLancItens(copy);
                                }}
                              />
                            ) : (
                              <Input
                                type="number"
                                className="w-28 ml-auto"
                                value={li.valor}
                                onChange={e => {
                                  const copy = [...lancItens];
                                  copy[idx].valor = Number(e.target.value);
                                  if (item && item.valor_total_contratado > 0) {
                                    copy[idx].percentual = (Number(e.target.value) / item.valor_total_contratado) * 100;
                                  }
                                  setLancItens(copy);
                                }}
                              />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                <div className="text-right font-semibold text-sm">
                  Total desta medição: {fmt(lancItens.reduce((s, li) => s + li.valor, 0))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Data de Pagamento</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn("w-full justify-start text-left font-normal", !lancDataPagamento && "text-muted-foreground")}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {lancDataPagamento ? format(lancDataPagamento, "dd/MM/yyyy") : "Selecione a data"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={lancDataPagamento}
                          onSelect={setLancDataPagamento}
                          initialFocus
                          className={cn("p-3 pointer-events-auto")}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <Label>Observação</Label>
                    <Textarea value={lancObs} onChange={e => setLancObs(e.target.value)} rows={2} />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowLancamento(false)}>Cancelar</Button>
                  <Button onClick={saveLancamento}>Lançar Medição</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <BookRelatoriosDialog open={bookOpen} onOpenChange={setBookOpen} modulo="Medição de Serviços de Obras" grupos={GRUPOS_BOOK_MEDICAO} montar={montarBook} filtrosLabel={filtrosBook} />
      <DoubleConfirmDelete open={!!deleteId} onOpenChange={(open) => !open && cancelDelete()} onConfirm={handleConfirmDelete} />
    </div>
  );
};

const MedicoesServicosPage = () => (
  <ContratosTerceirosProvider>
    <MedicoesServicos />
  </ContratosTerceirosProvider>
);

export default MedicoesServicosPage;
