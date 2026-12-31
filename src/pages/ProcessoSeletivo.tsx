import { reduzirFoto } from "@/lib/fotoFuncionario";
import { podeReverterCancelarRP } from "@/lib/cargosReversaoRP";
import LocalEntrevistaSelect from "@/components/LocalEntrevistaSelect";
import { lerArquivoBase64 } from "@/lib/compressFile";
import { anexoTemConteudo, localizarAnexoCompleto } from "@/lib/anexosCandidato";
import { baixarDataUrlComoArquivo, nomeSeguroArquivo } from "@/lib/downloadArquivo";
import { useParams, useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";

import { formatNumeroPS } from "./ProcessosSeletivos";
import { enviarWhatsApp } from "@/lib/whatsapp";
import { mensagemAgendamentoCandidato, mensagemAgendamentoEntrevistador } from "@/lib/agendamentoEntrevistador";
import { entrevistadoresDoCargo, nomesEntrevistadores } from "@/lib/entrevistadoresCargo";
import { naFila, situacaoEnvio, situacaoEnvioVarios, type ItemFila, type LinhaFila, type ResultadoDrenagem } from "@/lib/filaWhatsapp";
import { enfileirarWhatsApp, iniciarEnvioDaFila, lerFilaWhatsApp } from "@/lib/filaWhatsappEnvio";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TELEFONE_NOVO_CANDIDATO, telefoneNovoCandidato } from "@/lib/telefoneNovoCandidato";
import { useClientes } from "@/contexts/ClientesContext";
import { clienteIdDaUnidade } from "@/lib/unidadeRequisicao";
import { useState, useRef, useEffect, useCallback } from "react";
import { ArrowLeft, Plus, UserPlus, ClipboardCheck, ShieldCheck, CheckCircle2, XCircle, Clock, MinusCircle, Paperclip, FileText, Trash2, Pencil, CalendarDays, FileCheck, Zap, MoreVertical, Users, Printer, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useProcessoSeletivo,
  Candidato,
  EtapaCandidato,
  AnexoCandidato,
  DocumentoContratacao,
  DOCUMENTOS_OBRIGATORIOS,
} from "@/contexts/ProcessoSeletivoContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { downloadPdfFichaCandidato, downloadPdfProcessoSeletivo } from "@/lib/gerarPdfProcessoSeletivo";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import ValidacaoAdmissao, { validacaoPodeEfetivar } from "@/components/ValidacaoAdmissao";

const ESTADO_CIVIL_OPTIONS = ["Solteiro(a)", "Casado(a)", "Divorciado(a)", "Viúvo(a)", "União Estável"];

const DOCS_REMOVIDOS = ["Atestado de Antecedentes Criminais"];
const filtrarDocs = (docs?: DocumentoContratacao[]) =>
  (docs && docs.length > 0 ? docs : DOCUMENTOS_OBRIGATORIOS.map((n): DocumentoContratacao => ({ nome: n, entregue: false })))
    .filter((d) => !DOCS_REMOVIDOS.includes(d.nome));
import { useRequisicoes } from "@/contexts/RequisicaoContext";
import RequisicaoHistoricoTimeline from "@/components/RequisicaoHistoricoTimeline";
import { useAuth } from "@/contexts/AuthContext";
import { useFuncionarios } from "@/contexts/FuncionariosContext";
import { useCargos } from "@/contexts/CargosContext";
import { usePermissao } from "@/hooks/usePermissao";
import { toast } from "sonner";
import { isValidCPF } from "@/lib/validators";
import ProcessoSeletivoKPIs from "@/components/ProcessoSeletivoKPIs";
import { statusProcessoSeletivo } from "@/lib/statusProcessoSeletivo";
import { confirmarEnvioWhatsapp } from "@/lib/confirmacaoEnvioWhatsapp";
import { exibirData } from "@/lib/exibirData";

// Debounced Input to avoid saving on every keystroke
function DebouncedInput({ value: externalValue, onChange, delay = 800, ...props }: React.ComponentProps<"input"> & { delay?: number; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  const [localValue, setLocalValue] = useState(externalValue ?? "");
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirtyRef = useRef(false);
  useEffect(() => {
    if (!dirtyRef.current) setLocalValue(externalValue ?? "");
  }, [externalValue]);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dirtyRef.current = true;
    setLocalValue(e.target.value);
    clearTimeout(timerRef.current);
    const val = e.target.value;
    timerRef.current = setTimeout(() => {
      dirtyRef.current = false;
      onChange({ target: { value: val } } as React.ChangeEvent<HTMLInputElement>);
    }, delay);
  };
  const handleBlur = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      dirtyRef.current = false;
      onChange({ target: { value: localValue } } as unknown as React.ChangeEvent<HTMLInputElement>);
    }
  };
  useEffect(() => () => clearTimeout(timerRef.current), []);
  return <Input {...props} value={localValue} onChange={handleChange} onBlur={handleBlur} />;
}

function DebouncedTextarea({ value: externalValue, onChange, delay = 800, ...props }: React.ComponentProps<typeof Textarea> & { delay?: number; onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void }) {
  const [localValue, setLocalValue] = useState(externalValue ?? "");
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirtyRef = useRef(false);
  useEffect(() => {
    if (!dirtyRef.current) setLocalValue(externalValue ?? "");
  }, [externalValue]);
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    dirtyRef.current = true;
    setLocalValue(e.target.value);
    clearTimeout(timerRef.current);
    const val = e.target.value;
    timerRef.current = setTimeout(() => {
      dirtyRef.current = false;
      onChange({ target: { value: val } } as React.ChangeEvent<HTMLTextAreaElement>);
    }, delay);
  };
  const handleBlur = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      dirtyRef.current = false;
      onChange({ target: { value: localValue } } as unknown as React.ChangeEvent<HTMLTextAreaElement>);
    }
  };
  useEffect(() => () => clearTimeout(timerRef.current), []);
  return <Textarea {...props} value={localValue} onChange={handleChange} onBlur={handleBlur} />;
}

const etapaLabels: Record<EtapaCandidato, string> = {
  entrevista_psicologica: "Entrevista Psicológica",
  entrevista_tecnica: "Entrevista Técnica",
  liberacao: "Liberação",
  contratacao: "Contratação",
};

const statusIcons = {
  pendente: <Clock className="h-4 w-4 text-amber-500" />,
  aprovado: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
  neutro: <MinusCircle className="h-4 w-4 text-blue-500" />,
  reprovado: <XCircle className="h-4 w-4 text-red-500" />,
};

const statusBadge = {
  pendente: "bg-amber-100 text-amber-800 border-amber-200",
  aprovado: "bg-emerald-100 text-emerald-800 border-emerald-200",
  neutro: "bg-blue-100 text-blue-800 border-blue-200",
  reprovado: "bg-red-100 text-red-800 border-red-200",
};

const ProcessoSeletivoPage = () => {
  const { requisicaoId } = useParams<{ requisicaoId: string }>();
  const navigate = useNavigate();
  const { requisicoes, updateStatus } = useRequisicoes();
  const { getProcessoByRequisicao, criarProcesso, addCandidato, updateCandidato, importarCandidatos, avancarEtapa, carregarProcessoCompleto, removeCandidato } =
    useProcessoSeletivo();
  const { temAcessoTotal, usuarioLogado } = useAuth();
  const { clientes } = useClientes();
  const { funcionarios, addFuncionario } = useFuncionarios();
  const { tem } = usePermissao();
  const { cargos } = useCargos();
  const podeExcluirCandidato = podeReverterCancelarRP(cargos.find((cg) => cg.id === usuarioLogado?.cargoId)?.nome);
  const excluirCandidato = async (cand: { id: string; nome: string; contratacaoFinalizada?: boolean }) => {
    if (!podeExcluirCandidato || !processo) return;
    if (cand.contratacaoFinalizada) { toast.error("Candidato com contratação finalizada não pode ser excluído."); return; }
    if (!window.confirm(`Excluir o candidato ${cand.nome} deste processo seletivo?`)) return;
    await removeCandidato(processo.id, cand.id);
    toast.success("Candidato excluído.");
  };
  const { empresa } = useEmpresa();
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const gerarRelatorioProcesso = async () => {
    if (!processo) return;
    setGerandoPdf(true);
    try {
      await downloadPdfProcessoSeletivo({
        processo,
        requisicao,
        empresaLogoUrl: empresa?.logoUrl || undefined,
      });
    } catch (e: any) {
      console.error(e);
      toast.error(`Falha ao gerar o relatório: ${e?.message || e}`);
    } finally {
      setGerandoPdf(false);
    }
  };
  const gerarFichaCandidato = async (c: Candidato) => {
    if (!processo) return;
    try {
      await downloadPdfFichaCandidato({
        processo,
        requisicao,
        candidato: c,
        empresaLogoUrl: empresa?.logoUrl || undefined,
      });
    } catch (e: any) {
      console.error(e);
      toast.error(`Falha ao gerar a ficha: ${e?.message || e}`);
    }
  };
  const [agenda, setAgenda] = useState<Record<string, { data: string; hora: string; local: string }>>({});
  const [enviandoAgenda, setEnviandoAgenda] = useState<string | null>(null);
  const [enviandoWhatsappLiberacao, setEnviandoWhatsappLiberacao] = useState<string | null>(null);
  const [falhaWhatsappLiberacao, setFalhaWhatsappLiberacao] = useState<Record<string, string>>({});
  const podeAddCandidato = tem("processos_seletivos.adicionar_candidato");
  const podeEditar = tem("processos_seletivos.editar");
  const podeAvaliar = tem("processos_seletivos.avaliar_candidato");
  const podeStatusPS = (s: "aprovado" | "neutro" | "reprovado") =>
    tem(`processos_seletivos.status.${s}`);

  // Fila de WhatsApp dos agendamentos deste processo: previsão de envio e confirmação.
  const queryClient = useQueryClient();
  const processoFila = requisicaoId ? getProcessoByRequisicao(requisicaoId) : undefined;
  const processoFilaId = processoFila?.id;
  const chaveFila = ["whatsapp-fila", processoFilaId];
  const [resultadoFila, setResultadoFila] = useState<ResultadoDrenagem | null>(null);
  const { data: fila = [], error: erroLeituraFila, dataUpdatedAt: filaAtualizadaEm } = useQuery<LinhaFila[]>({
    queryKey: chaveFila,
    queryFn: () => lerFilaWhatsApp(`${processoFilaId}:`),
    enabled: !!processoFilaId,
    refetchInterval: (q) => (naFila(q.state.data ?? []) ? 10_000 : false),
  });
  const atualizarFila = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["whatsapp-fila"] });
  }, [queryClient]);
  const retomarFila = useCallback(() => {
    setResultadoFila(null);
    void iniciarEnvioDaFila(atualizarFila).then(setResultadoFila);
  }, [atualizarFila]);
  const haNaFila = naFila(fila);
  // Mensagens que ficaram na fila (tela fechada antes do envio) saem quando o processo é aberto.
  useEffect(() => {
    if (naFila(fila) && !(resultadoFila?.tipo === "interrompida" && resultadoFila.autorizacao)) retomarFila();
    // A leitura periódica retoma após falhas temporárias, mesmo se ainda houver pendentes.
    // Uma perda de autorização exige nova entrada ou retomada explícita, nunca um loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filaAtualizadaEm, retomarFila]);
  const filaPorId = (id?: string) => (id ? fila.find((l) => l.id === id) : undefined);
  // Uma mensagem por entrevistador; agendamentos antigos guardam só um identificador.
  const idsFilaEntrevistadores = (c: Candidato) =>
    c.agendamentoFilaEntrevistadorIds?.length ? c.agendamentoFilaEntrevistadorIds : c.agendamentoFilaEntrevistadorId ? [c.agendamentoFilaEntrevistadorId] : [];
  const situacaoEntrevistadores = (c: Candidato) =>
    situacaoEnvioVarios(idsFilaEntrevistadores(c).flatMap((id) => filaPorId(id) ?? []), c.agendamentoEntrevistadorEnviadoEm);
  // Confirma no cadastro do candidato o que a fila registrou (relatórios e ficha leem de lá).
  const confirmadosRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!processoFila || !podeAvaliar) return;
    for (const c of processoFila.candidatos) {
      const cand = filaPorId(c.agendamentoFilaCandidatoId);
      const ent = situacaoEntrevistadores(c);
      const entChave = idsFilaEntrevistadores(c).join(",");
      const patch: Partial<Candidato> = {};
      const marca: string[] = [];
      if (cand?.status === "enviado" && cand.enviado_em && c.agendamentoEnviadoEm !== cand.enviado_em) {
        patch.agendamentoEnviadoEm = cand.enviado_em; marca.push(`${cand.id}:enviado`);
      }
      if (entChave && ent.tipo === "enviado" && c.agendamentoEntrevistadorEnviadoEm !== ent.em) {
        patch.agendamentoEntrevistadorEnviadoEm = ent.em; patch.agendamentoEntrevistadorErro = ""; marca.push(`${entChave}:enviado`);
      }
      if (entChave && ent.tipo === "falhou" && c.agendamentoEntrevistadorErro !== ent.erro) {
        patch.agendamentoEntrevistadorErro = ent.erro; marca.push(`${entChave}:falhou:${ent.erro}`);
      }
      if (marca.length === 0 || marca.every((m) => confirmadosRef.current.has(m))) continue;
      marca.forEach((m) => confirmadosRef.current.add(m));
      void updateCandidato(processoFila.id, c.id, patch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fila, processoFila, podeAvaliar]);


  const requisicaoCache = requisicoes.find((r) => r.id === requisicaoId);

  // Fallback: se a lista ainda não carregou (ou está desatualizada), busca a RP direto no banco
  const [requisicaoFallback, setRequisicaoFallback] = useState<any | null>(null);
  const [buscandoReq, setBuscandoReq] = useState(false);
  useEffect(() => {
    if (requisicaoCache || !requisicaoId) return;
    let cancel = false;
    setBuscandoReq(true);
    (supabase as any)
      .from("requisicoes")
      .select("*")
      .eq("id", requisicaoId)
      .maybeSingle()
      .then(({ data }: any) => {
        if (cancel) return;
        setRequisicaoFallback(
          data
            ? {
                id: data.id,
                numero: data.numero ?? 0,
                dataCriacao: data.data_criacao ?? "",
                unidade: data.unidade ?? "",
                cargoNome: data.cargo_nome ?? "",
                cargoId: data.cargo_id ?? "",
                jornada: data.jornada ?? "",
                salarioVaga: data.salario_vaga ?? "",
                indicados: data.indicados ?? [],
                status: data.status ?? "Pendente",
                historicoStatus: data.historico_status ?? [],
              }
            : null,
        );
        setBuscandoReq(false);
      });
    return () => { cancel = true; };
  }, [requisicaoId, requisicaoCache]);

  const requisicao: any = requisicaoCache || requisicaoFallback;

  // Auto-create processo if it doesn't exist
  let processo = getProcessoByRequisicao(requisicaoId || "");
  if (!processo && requisicaoId && requisicao?.status === "Aprovada") {
    processo = criarProcesso(requisicaoId);
  }

  // A listagem vem sem os arquivos anexados (para abrir rápido).
  // Ao abrir um processo, carrega a versão completa com os anexos.
  const completoRef = useRef<string | null>(null);
  const processoId = processo?.id;
  useEffect(() => {
    if (!processoId || completoRef.current === processoId) return;
    completoRef.current = processoId;
    carregarProcessoCompleto(processoId);
  }, [processoId, carregarProcessoCompleto]);



  // Recupera automaticamente os indicados da requisição aprovada como candidatos
  const importIndicadosRef = useRef<string | null>(null);
  useEffect(() => {
    if (!processo || !requisicao || requisicao.status !== "Aprovada") return;
    const indicados = requisicao.indicados || [];
    if (indicados.length === 0) return;
    if (importIndicadosRef.current === processo.id) return;
    importIndicadosRef.current = processo.id;
    importarCandidatos(
      processo.id,
      indicados.map((i) => ({
        nome: i.nome,
        telefone: i.telefone,
        email: i.email,
        cpf: i.cpf,
        dataNascimento: i.dataNascimento,
        anexos: i.curriculo ? [i.curriculo] : [],
      })),
    ).then((qtd) => {
      if (qtd > 0) toast.success(`${qtd} indicado(s) da requisição importado(s) como candidato(s).`);
    });
  }, [processo?.id, requisicao?.status]);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingCandidato, setEditingCandidato] = useState<Candidato | null>(null);
  const [newCandidato, setNewCandidato] = useState({ nome: "", telefone: TELEFONE_NOVO_CANDIDATO, email: "", cpf: "", dataNascimento: "" });
  const [anexos, setAnexos] = useState<AnexoCandidato[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [selectedTab, setSelectedTab] = useState<string>("candidatos");
  const validacaoRef = useRef<Record<string, { ficha: any; docs: any[] }>>({});


  if (!requisicao) {
    if (buscandoReq || (requisicoes.length === 0 && !requisicaoFallback)) {
      return (
        <div className="container max-w-full mx-auto px-4 py-8">
          <p className="text-muted-foreground">Carregando requisição...</p>
        </div>
      );
    }
    return (
      <div className="container max-w-full mx-auto px-4 py-8">
        <p className="text-muted-foreground">Requisição não encontrada.</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
        </Button>
      </div>
    );
  }

  if (!processo) {
    if (requisicao.status !== "Aprovada") {
      return (
        <div className="container max-w-full mx-auto px-4 py-8">
          <p className="text-muted-foreground">
            A requisição está com status "{requisicao.status}". O processo seletivo só pode ser iniciado após a aprovação.
          </p>
          <Button variant="ghost" className="mt-4" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
          </Button>
        </div>
      );
    }
    return (
      <div className="container max-w-full mx-auto px-4 py-8">
        <p className="text-muted-foreground">Iniciando processo seletivo...</p>
      </div>
    );

  }

  const handleAddCandidato = () => {
    if (!podeAddCandidato) { toast.error("Você não possui permissão para esta ação."); return; }
    if (!newCandidato.nome.trim()) {
      toast.error("Informe o nome do candidato.");
      return;
    }
    const cpfDigits = newCandidato.cpf.replace(/\D/g, "");
    if (!isValidCPF(cpfDigits)) {
      toast.error("CPF inválido. Verifique o número informado.");
      return;
    }
    if (!newCandidato.dataNascimento) {
      toast.error("Informe a data de nascimento.");
      return;
    }
    if (processo!.candidatos.length >= 5) {
      toast.error("Limite de 5 candidatos atingido.");
      return;
    }
    addCandidato(processo!.id, { ...newCandidato, telefone: telefoneNovoCandidato(newCandidato.telefone), cpf: cpfDigits, anexos });
    setNewCandidato({ nome: "", telefone: TELEFONE_NOVO_CANDIDATO, email: "", cpf: "", dataNascimento: "" });
    setAnexos([]);
    setShowAddDialog(false);
    toast.success("Candidato adicionado com sucesso.");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach(async (file) => {
      if (file.size > 2 * 1024 * 1024) {
        toast.error(`Arquivo "${file.name}" excede 2MB.`);
        return;
      }
      const base64 = await lerArquivoBase64(file);
      setAnexos((prev) => [...prev, { nome: file.name, tipo: file.type, base64 }]);
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // A lista em cache pode trazer só o nome do anexo; nesse caso o conteúdo é buscado
  // no processo completo antes de salvar, para nunca baixar um arquivo vazio.
  const handleDownloadAnexo = async (candidatoId: string, indice: number, anexo: AnexoCandidato) => {
    try {
      let completo: AnexoCandidato | null = anexoTemConteudo(anexo) ? anexo : null;
      if (!completo && processo) {
        const full = await carregarProcessoCompleto(processo.id);
        completo = localizarAnexoCompleto(full?.candidatos.find((c) => c.id === candidatoId)?.anexos, indice, anexo.nome);
      }
      if (!completo) { toast.error("Não foi possível carregar este arquivo. Atualize a página e tente novamente."); return; }
      baixarDataUrlComoArquivo(completo.base64, nomeSeguroArquivo(completo.nome, "curriculo"));
    } catch {
      toast.error("Não foi possível baixar este arquivo. Tente novamente.");
    }
  };

  const openEditDialog = (c: Candidato) => {
    setEditingCandidato({ ...c });
  };

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !editingCandidato) return;
    Array.from(files).forEach(async (file) => {
      if (file.size > 2 * 1024 * 1024) {
        toast.error(`Arquivo "${file.name}" excede 2MB.`);
        return;
      }
      const base64 = await lerArquivoBase64(file);
      setEditingCandidato((prev) =>
        prev ? { ...prev, anexos: [...(prev.anexos || []), { nome: file.name, tipo: file.type, base64 }] } : prev
      );
    });
    if (editFileInputRef.current) editFileInputRef.current.value = "";
  };

  const handleSaveEdit = () => {
    if (!editingCandidato) return;
    if (!podeEditar) { toast.error("Você não possui permissão para esta ação."); return; }
    if (!editingCandidato.nome.trim()) {
      toast.error("Informe o nome do candidato.");
      return;
    }
    const cpfDigits = (editingCandidato.cpf || "").replace(/\D/g, "");
    if (!isValidCPF(cpfDigits)) {
      toast.error("CPF inválido. Verifique o número informado.");
      return;
    }
    if (!editingCandidato.dataNascimento) {
      toast.error("Informe a data de nascimento.");
      return;
    }
    updateCandidato(processo!.id, editingCandidato.id, {
      nome: editingCandidato.nome,
      email: editingCandidato.email,
      telefone: editingCandidato.telefone,
      cpf: cpfDigits,
      dataNascimento: editingCandidato.dataNascimento,
      anexos: editingCandidato.anexos,
    });
    setEditingCandidato(null);
    toast.success("Candidato atualizado.");
  };

  const handleSalvarParecer = (candidatoId: string, field: string, value: string) => {
    if (!podeAvaliar) { toast.error("Você não possui permissão para esta ação."); return; }
    updateCandidato(processo!.id, candidatoId, { [field]: value });
  };

  const enviarMensagemLiberacao = async (
    candidato: Candidato,
    tipo: "aprovacao" | "portal",
    mensagem: string,
  ): Promise<boolean> => {
    const toastId = `whatsapp-liberacao-${candidato.id}`;
    const rotulo = tipo === "portal" ? "link do portal" : "aviso de aprovação";
    setEnviandoWhatsappLiberacao(candidato.id);
    setFalhaWhatsappLiberacao((prev) => ({ ...prev, [candidato.id]: "" }));
    toast.loading(`Enviando ${rotulo} para ${candidato.nome}...`, { id: toastId });
    try {
      const campo = tipo === "portal" ? "portalEnviadoEm" : "avisoAprovacaoEnviadoEm";
      const resultado = await confirmarEnvioWhatsapp({
        enviar: () => enviarWhatsApp(candidato.telefone, mensagem),
        registrar: async (enviadoEm) => {
          await updateCandidato(processo!.id, candidato.id, { [campo]: enviadoEm });
        },
      });
      if (resultado.success) {
        toast.success(`WhatsApp enviado para ${candidato.nome}.`, { id: toastId });
        return true;
      }
      const erro = resultado.error || "O WhatsApp não confirmou o envio.";
      setFalhaWhatsappLiberacao((prev) => ({ ...prev, [candidato.id]: erro }));
      toast.error(`Não foi possível enviar o ${rotulo}: ${erro}`, { id: toastId });
      return false;
    } catch {
      const erro = "Não foi possível concluir o envio. Tente novamente.";
      setFalhaWhatsappLiberacao((prev) => ({ ...prev, [candidato.id]: erro }));
      toast.error(erro, { id: toastId });
      return false;
    } finally {
      setEnviandoWhatsappLiberacao(null);
    }
  };

  const enviarLinkPortalCandidato = async (candidato: Candidato): Promise<boolean> => {
    if (!candidato.telefone) {
      toast.error("Candidato sem telefone cadastrado. O link do portal não foi enviado.");
      return false;
    }
    const mensagem =
      `Olá ${candidato.nome}! Você foi aprovado(a) na etapa de Liberação do processo seletivo` +
      (requisicao?.cargoNome ? ` para a vaga de ${requisicao.cargoNome}` : "") +
      ` da LASANT CONSTRUÇÕES.\n\n` +
      `Para prosseguir com a contratação, acesse o link abaixo, leia e aceite os termos da LGPD e anexe seus documentos, através do portal do funcionário.\n\n` +
      `Lá você deverá cadastrar seu acesso.\n\n` +
      `Após o acesso, enviar os documentos e aguardar aprovação dos documentos pelo RH/DP\n\n` +
      `https://app.lasant.com.br\n\n` +
      `Em caso de dúvidas entre em contato com RH (21) 99941-8169`;
    return enviarMensagemLiberacao(candidato, "portal", mensagem);
  };

  const handleAprovarEtapa = async (candidato: Candidato, statusField: string, status: "aprovado" | "neutro" | "reprovado") => {
    if (!podeAvaliar) { toast.error("Você não possui permissão para esta ação."); return; }
    if (!podeStatusPS(status)) { toast.error(`Você não possui permissão para marcar candidato como "${status}".`); return; }
    const updates: Partial<Candidato> = { [statusField]: status };

    if (statusField === "statusLiberacao" && status === "aprovado") {
      updates.liberadoPor = "Usuário Autorizado";
    }

    // Se aprovado ou neutro, avançar etapa na mesma atualização
    if (status === "aprovado" || status === "neutro") {
      const etapas: EtapaCandidato[] = ["entrevista_psicologica", "entrevista_tecnica", "liberacao", "contratacao"];
      const idx = etapas.indexOf(candidato.etapaAtual);
      if (idx < etapas.length - 1) {
        const nextEtapa = etapas[idx + 1];
        updates.etapaAtual = nextEtapa;
        const dateNow = new Date().toLocaleDateString("pt-BR");
        if (nextEtapa === "entrevista_tecnica") updates.dataEntrevistaTecnica = dateNow;
        else if (nextEtapa === "liberacao") updates.dataLiberacao = dateNow;
        else if (nextEtapa === "contratacao") updates.dataContratacao = dateNow;
      }
    }

    await updateCandidato(processo!.id, candidato.id, updates);

    if (statusField === "statusPsicologico" && (status === "aprovado" || status === "neutro")) {
      void avisarEntrevistador([candidato.nome]);
    }

    // Mapeamento de etapa para label
    const etapaMap: Record<string, string> = {
      statusPsicologico: "Entrevista Psicológica",
      statusTecnico: "Entrevista Técnica",
      statusLiberacao: "Liberação",
    };
    const etapaLabel = etapaMap[statusField] || statusField;
    const statusLabel = status === "aprovado" ? "aprovado(a)" : status === "reprovado" ? "reprovado(a)" : "avaliado(a) como neutro";

    // Notificações para cliente/unidade desativadas — apenas o candidato é notificado, e somente após a liberação.

    // Liberação aprovada: aguarda a resposta do WhatsApp antes de confirmar e registrar o envio.
    if (statusField === "statusLiberacao" && status === "aprovado") {
      await enviarLinkPortalCandidato(candidato);
    }

    if (status === "aprovado") {
      toast.success(`Candidato ${candidato.nome} aprovado nesta etapa.`);
    } else if (status === "neutro") {
      toast.info(`Candidato ${candidato.nome} marcado como neutro e avançou para próxima etapa.`);
    } else {
      toast.info(`Candidato ${candidato.nome} reprovado nesta etapa.`);
    }
  };

  const avisarAprovacaoCandidato = async (candidato: Candidato) => {
    if (!candidato.telefone) { toast.error("Candidato sem telefone cadastrado."); return; }
    const cargo = requisicao?.cargoNome || "a função";
    const msg =
      `Olá, ${candidato.nome}! Tudo bem?\n\n` +
      `Temos o prazer de informar que você foi aprovado(a) no processo seletivo da LASANT CONSTRUÇÕES para a função de ${cargo}.\n\n` +
      `Parabenizamos você pela aprovação e agradecemos pelo interesse em fazer parte da nossa equipe!\n\n` +
      `Para darmos continuidade ao processo de admissão, pedimos que aguarde o contato do nosso Departamento de Recursos Humanos, que encaminhará as orientações sobre documentação, exame admissional e data prevista para início das atividades.\n\n` +
      `Seja bem-vindo(a) à LASANT Construções! Esperamos construir juntos uma trajetória de muito aprendizado, crescimento e excelentes resultados.\n\n` +
      `Atenciosamente,\nDepartamento de Recursos Humanos\nLASANT CONSTRUÇÕES LTDA.`;
    await enviarMensagemLiberacao(candidato, "aprovacao", msg);
  };

  const getEntrevistadores = () => {
    const cargo = cargos.find((c) => c.id === requisicao?.cargoId) ||
      cargos.find((c) => (c.nome || "").trim().toLowerCase() === (requisicao?.cargoNome || "").trim().toLowerCase());
    return entrevistadoresDoCargo(cargo).map((e) => {
      const f: any = funcionarios.find((x: any) => x.id === e.id);
      const tel = [f?.telefoneWhatsapp, f?.telefone].map((t: string) => (t || "").replace(/\D/g, "")).find((t: string) => t.length > 4) || "";
      return { nome: f?.nome || e.nome || "", telefone: tel };
    });
  };

  const avisarEntrevistador = async (nomes: string[]) => {
    const ents = getEntrevistadores();
    if (ents.length === 0) { toast.warning("Cargo sem \"Quem entrevista\" cadastrado — entrevistador não foi avisado."); return; }
    for (const ent of ents) await avisarUmEntrevistador(ent, nomes);
  };

  const avisarUmEntrevistador = async (ent: { nome: string; telefone: string }, nomes: string[]) => {
    if (!ent.telefone) { toast.warning(`${ent.nome} não tem telefone/WhatsApp cadastrado — não foi avisado.`); return; }
    const lista = nomes.map((n) => `• ${n}`).join("\n");
    const msg =
      `Olá, ${ent.nome}!\n\n` +
      `A psicóloga aprovou ${nomes.length > 1 ? "os seguintes candidatos" : "o seguinte candidato"} no processo seletivo ${processo ? formatNumeroPS(processo) : ""}` +
      (requisicao?.cargoNome ? ` para o cargo de ${requisicao.cargoNome}` : "") + `:\n\n${lista}\n\n` +
      `Acesse o SGM, aba "Agendamento" do processo seletivo, para informar dia, horário e local da entrevista técnica.\n\nLASANT CONSTRUÇÕES LTDA.`;
    const r = await enviarWhatsApp(ent.telefone, msg);
    if (r.success) toast.success(`Entrevistador ${ent.nome} avisado por WhatsApp.`);
    else toast.error(`Falha ao avisar o entrevistador: ${r.error}`);
  };

  const salvarAgendamento = async (c: Candidato) => {
    const a = agenda[c.id] || { data: c.agendamentoData || "", hora: c.agendamentoHora || "", local: c.agendamentoLocal || "" };
    if (!a.data || !a.hora || !a.local.trim()) { toast.error("Informe dia, horário e local."); return; }
    setEnviandoAgenda(c.id);
    try {
      const referencia = `${processo!.id}:${c.id}`;
      const ents = getEntrevistadores();
      const dadosAviso = {
        entrevistador: ents[0] ?? null, entrevistadores: ents.map((e) => e.nome), candidato: c.nome, processo: formatNumeroPS(processo!),
        rp: requisicao?.numero || "-", cargo: requisicao?.cargoNome || "",
        data: a.data, hora: a.hora, local: a.local,
      };
      const itens: ItemFila[] = [];
      if (c.telefone) {
        itens.push({
          telefone: c.telefone, mensagem: mensagemAgendamentoCandidato(dadosAviso),
          origem: "agendamento_candidato", referencia,
        });
      }
      // Uma cópia por entrevistador; quem não tem telefone entra na lista de não avisados.
      const errosEntrevistador: string[] = [];
      const inicioEntrevistadores = itens.length;
      if (ents.length === 0) errosEntrevistador.push('Cargo sem "Quem entrevista" cadastrado.');
      for (const ent of ents) {
        const aviso = mensagemAgendamentoEntrevistador({ ...dadosAviso, entrevistador: ent });
        if ("erro" in aviso) errosEntrevistador.push(aviso.erro);
        else itens.push({ ...aviso, origem: "agendamento_entrevistador", referencia });
      }

      // A mensagem entra na fila e a tela é liberada; o envio e a confirmação vêm depois.
      const resultados = await enfileirarWhatsApp(itens);
      const doCandidato = c.telefone ? resultados[0] : undefined;
      const dosEntrevistadores = resultados.slice(inicioEntrevistadores);
      for (const r of dosEntrevistadores) if (!r.success) errosEntrevistador.push(r.error || "Não foi possível colocar a mensagem na fila.");
      const entrevistadorErro = Array.from(new Set(errosEntrevistador)).join("; ");
      const naFilaEntrevistadores = dosEntrevistadores.filter((r) => r.success && r.id);

      const novas: LinhaFila[] = [];
      const incluir = (r: typeof doCandidato, origem: string) => {
        if (r?.success && r.id) novas.push({ id: r.id, origem, referencia, status: "pendente", previsto_para: r.previstoPara || new Date().toISOString(), enviado_em: null, erro: null });
      };
      incluir(doCandidato, "agendamento_candidato");
      dosEntrevistadores.forEach((r) => incluir(r, "agendamento_entrevistador"));
      queryClient.setQueryData<LinhaFila[]>(chaveFila, (atual = []) => [...novas, ...atual]);

      await updateCandidato(processo!.id, c.id, {
        agendamentoData: a.data, agendamentoHora: a.hora, agendamentoLocal: a.local.trim(), agendamentoEnviadoEm: "",
        agendamentoEntrevistadorEnviadoEm: "", agendamentoEntrevistadorErro: entrevistadorErro,
        agendamentoFilaCandidatoId: doCandidato?.success ? doCandidato.id || "" : "",
        agendamentoFilaEntrevistadorId: naFilaEntrevistadores[0]?.id || "",
        agendamentoFilaEntrevistadorIds: naFilaEntrevistadores.map((r) => r.id!),
      });

      const hora = (iso?: string) => (iso ? new Date(iso).toLocaleString("pt-BR") : "em instantes");
      if (!c.telefone) toast.warning("Agendamento salvo, mas o candidato não tem telefone cadastrado.");
      else if (doCandidato?.success) toast.success(`Agendamento salvo. Mensagem de ${c.nome} na fila — previsão de envio: ${hora(doCandidato.previstoPara)}.`);
      else toast.error(`Agendamento salvo, mas a mensagem do candidato não entrou na fila: ${doCandidato?.error}`);
      if (naFilaEntrevistadores.length) toast.success(`${naFilaEntrevistadores.length > 1 ? `${naFilaEntrevistadores.length} entrevistadores` : "Entrevistador"} na fila — previsão de envio: ${hora(naFilaEntrevistadores.at(-1)?.previstoPara)}.`);
      if (entrevistadorErro) toast.error(`Entrevistador não avisado: ${entrevistadorErro}`);

      if (novas.length > 0) retomarFila();
    } finally {
      setEnviandoAgenda(null);
    }
  };

  const handleAprovacaoExpressa = async (candidato: Candidato) => {

    if (!podeAvaliar) { toast.error("Você não possui permissão para esta ação."); return; }
    if (!podeStatusPS("aprovado")) { toast.error('Você não possui permissão para marcar candidato como "aprovado".'); return; }
    const dateNow = new Date().toLocaleDateString("pt-BR");
    const marca = `[Aprovação Expressa em ${dateNow}]`;
    await updateCandidato(processo!.id, candidato.id, {
      statusPsicologico: "aprovado",
      statusTecnico: "aprovado",
      parecerPsicologo: candidato.parecerPsicologo?.trim() || `Aprovado automaticamente via Aprovação Expressa. ${marca}`,
      parecerTecnico: candidato.parecerTecnico?.trim() || `Aprovado automaticamente via Aprovação Expressa. ${marca}`,
      dataEntrevistaTecnica: candidato.dataEntrevistaTecnica || dateNow,
      dataLiberacao: dateNow,
      etapaAtual: "liberacao",
      statusLiberacao: "pendente",
    });
    toast.success(`${candidato.nome} aprovado(a) por Aprovação Expressa — aguardando Liberação.`);
  };

  const getEtapaStatus = (c: Candidato, etapa: EtapaCandidato) => {
    if (etapa === "entrevista_psicologica") return c.statusPsicologico;
    if (etapa === "entrevista_tecnica") return c.statusTecnico;
    if (etapa === "liberacao") return c.statusLiberacao;
    return "aprovado";
  };

  const etapas: EtapaCandidato[] = ["entrevista_psicologica", "entrevista_tecnica", "liberacao"];
  const processoCancelado = statusProcessoSeletivo(processo.candidatos, requisicao.status) === "cancelado";

  return (
    <div className="bg-background">
      <div className="container max-w-full mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6 animate-fade-up">
          <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate("/processos-seletivos")}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Voltar aos Processos Seletivos
          </Button>
          <div className="flex items-center gap-2 text-primary mb-1">
            <ClipboardCheck className="h-4 w-4" />
            <span className="text-xs font-medium uppercase tracking-wider">
              Processo Seletivo Nº {formatNumeroPS(processo)}
            </span>
            {processoCancelado && (
              <Badge variant="outline" className="bg-gray-200 text-gray-700 border-gray-300">Cancelado</Badge>
            )}
          </div>
          <h1 className="text-xl font-bold text-foreground">
            {requisicao.cargoNome} — {requisicao.unidade}
          </h1>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm text-muted-foreground">
                Requisição de {requisicao.dataCriacao} · {processo.candidatos.length}/5 candidatos
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={gerandoPdf || processo.candidatos.length === 0}
              onClick={gerarRelatorioProcesso}
            >
              <Printer className="h-4 w-4" /> {gerandoPdf ? "Gerando PDF..." : "Relatório do Processo"}
            </Button>
          </div>
        </div>

        {/* Indicadores resumidos do processo */}
        <ProcessoSeletivoKPIs
          candidatos={processo.candidatos.map((c) => ({ ...c, processoCancelado: processoCancelado }))}
          className="mb-6"
        />

        {/* Histórico de Eventos da Requisição */}
        <Card className="mb-6 animate-fade-up">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary" />
              Histórico da Requisição #{requisicao.numero}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RequisicaoHistoricoTimeline historico={requisicao.historicoStatus} />
          </CardContent>
        </Card>


        {/* Workflow Timeline */}
        {processo.candidatos.length > 0 && (
          <Card className="mb-6 animate-fade-up">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" />
                Workflow do Processo
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-table-header/85 text-table-header-foreground">
                    <tr className="border-b">
                      <th className="text-left py-2 pr-4 font-medium text-table-header-foreground/85">Candidato</th>
                      <th className="text-center py-2 px-3 font-medium text-table-header-foreground/85">Ent. Psicológica</th>
                      <th className="text-center py-2 px-3 font-medium text-table-header-foreground/85">Ent. Técnica</th>
                      <th className="text-center py-2 px-3 font-medium text-table-header-foreground/85">Liberação</th>
                      <th className="text-center py-2 pl-3 font-medium text-table-header-foreground/85">Contratação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {processo.candidatos.map((c) => {
                      const etapaOrder: EtapaCandidato[] = ["entrevista_psicologica", "entrevista_tecnica", "liberacao", "contratacao"];
                      const currentIdx = etapaOrder.indexOf(c.etapaAtual);
                      const dates = [
                        c.dataEntrevistaPsicologica,
                        c.dataEntrevistaTecnica,
                        c.dataLiberacao,
                        c.dataContratacao,
                      ];
                      // Detecta a etapa onde o candidato foi reprovado (encerra o processo)
                      const reprovadoIdx = etapaOrder.findIndex(et => getEtapaStatus(c, et) === "reprovado");
                      const isEncerrado = reprovadoIdx !== -1;
                      return (
                        <tr key={c.id} className={`border-b last:border-0 ${isEncerrado ? "opacity-90" : ""}`}>
                          <td className="py-2.5 pr-4 font-medium text-foreground whitespace-nowrap">
                            {c.nome}
                            {isEncerrado && (
                              <span className="ml-2 text-[10px] font-semibold text-red-600 uppercase">Reprovado</span>
                            )}
                          </td>
                          {etapaOrder.map((etapa, idx) => {
                            const status = getEtapaStatus(c, etapa);
                            const isReprovadoAqui = status === "reprovado";
                            const isAfterReprovado = isEncerrado && idx > reprovadoIdx;
                            const isCompleted = !isEncerrado && idx < currentIdx;
                            const isCurrent = !isEncerrado && idx === currentIdx;
                            return (
                              <td key={etapa} className="text-center py-2.5 px-3">
                                <div className="flex flex-col items-center gap-1">
                                  <div className={`h-6 w-6 rounded-full flex items-center justify-center ${
                                    isReprovadoAqui
                                      ? "bg-red-100 text-red-600 ring-2 ring-red-300"
                                      : isAfterReprovado
                                        ? "bg-red-50 text-red-400"
                                        : isCompleted
                                          ? "bg-emerald-100 text-emerald-600"
                                          : isCurrent
                                            ? "bg-primary/10 text-primary ring-2 ring-primary/30"
                                            : "bg-muted text-muted-foreground"
                                  }`}>
                                    {isReprovadoAqui || isAfterReprovado ? (
                                      <XCircle className="h-3.5 w-3.5" />
                                    ) : isCompleted ? (
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                    ) : isCurrent ? (
                                      <Clock className="h-3.5 w-3.5" />
                                    ) : (
                                      <span className="text-[10px] font-medium">{idx + 1}</span>
                                    )}
                                  </div>
                                  {isAfterReprovado ? (
                                    <span className="text-[10px] text-red-400">Encerrado</span>
                                  ) : dates[idx] ? (
                                    <span className="text-[10px] text-muted-foreground">{exibirData(dates[idx])}</span>
                                  ) : (
                                    <span className="text-[10px] text-muted-foreground/40">—</span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="candidatos" className="text-black data-[state=active]:text-black">Candidatos</TabsTrigger>
            <TabsTrigger value="etapa1" className="text-black data-[state=active]:text-black">1. Psicológica</TabsTrigger>
            <TabsTrigger value="agendamento" className="text-black data-[state=active]:text-black">Agendamento</TabsTrigger>
            <TabsTrigger value="etapa2" className="text-black data-[state=active]:text-black">2. Técnica</TabsTrigger>
            <TabsTrigger value="etapa3" className="text-black data-[state=active]:text-black">3. Liberação</TabsTrigger>
            <TabsTrigger value="etapa4" className="text-black data-[state=active]:text-black">4. Contratação</TabsTrigger>
          </TabsList>

          {/* TAB: Candidatos */}
          <TabsContent value="candidatos">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-foreground">Lista de Candidatos</h2>
              {podeAddCandidato && processo.candidatos.length < 5 && !processo.candidatos.some((c) => c.etapaAtual === "contratacao" || c.contratacaoFinalizada) && (
                <Button size="sm" onClick={() => setShowAddDialog(true)} className="gap-1">
                  <Plus className="h-4 w-4" /> Adicionar
                </Button>
              )}
            </div>
            {processo.candidatos.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  <UserPlus className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                  Nenhum candidato adicionado ainda.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3">
                {processo.candidatos.map((c) => (
                  <Card key={c.id}>
                    <CardContent className="py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm">{c.nome}</p>
                          <p className="text-xs text-muted-foreground">
                            {c.email} {c.telefone && `· ${c.telefone}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                <MoreVertical className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => gerarFichaCandidato(c)}>
                                <Printer className="h-4 w-4 mr-2" /> Imprimir ficha do candidato
                              </DropdownMenuItem>
                              {podeEditar && (
                                <DropdownMenuItem onClick={() => openEditDialog(c)}>
                                  <Pencil className="h-4 w-4 mr-2" /> Editar candidato
                                </DropdownMenuItem>
                              )}
                              {c.etapaAtual === "entrevista_psicologica" && c.statusPsicologico === "pendente" && podeAvaliar && podeStatusPS("aprovado") && (
                                <DropdownMenuItem onClick={() => handleAprovacaoExpressa(c)}>
                                  <Zap className="h-4 w-4 mr-2 text-amber-500" /> Aprovação Expressa
                                </DropdownMenuItem>
                              )}
                              {podeExcluirCandidato && !c.contratacaoFinalizada && (
                                <DropdownMenuItem className="text-red-600" onClick={() => excluirCandidato(c)}>
                                  <Trash2 className="h-4 w-4 mr-2" /> Excluir candidato
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <Badge variant="outline" className={statusBadge[getEtapaStatus(c, c.etapaAtual)]}>
                            {etapaLabels[c.etapaAtual]}
                          </Badge>
                          {statusIcons[getEtapaStatus(c, c.etapaAtual)]}
                        </div>
                      </div>
                      {c.anexos && c.anexos.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {c.anexos.map((a, i) => (
                            <button
                              key={i}
                              onClick={() => void handleDownloadAnexo(c.id, i, a)}
                              className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs text-muted-foreground hover:bg-muted transition-colors"
                            >
                              <FileText className="h-3 w-3" />
                              <span className="truncate max-w-[120px]">{a.nome}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB: Etapa 1 – Entrevista Psicológica */}
          <TabsContent value="etapa1">
            <h2 className="text-lg font-semibold text-foreground mb-4">Entrevista Psicológica</h2>
            {processo.candidatos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Adicione candidatos primeiro.</p>
            ) : (
              <div className="grid gap-4">
                {processo.candidatos.map((c) => {
                  const isCurrentEtapa = c.etapaAtual === "entrevista_psicologica";
                  const isPast = ["entrevista_tecnica", "liberacao", "contratacao"].includes(c.etapaAtual);
                  return (
                    <Card key={c.id} className={!isCurrentEtapa && !isPast ? "opacity-50" : ""}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex flex-wrap items-center justify-between gap-2">
                          {c.nome}
                          <Badge variant="outline" className={statusBadge[c.statusPsicologico]}>
                            {c.statusPsicologico === "pendente" ? "Pendente" : c.statusPsicologico === "aprovado" ? "Aprovado" : c.statusPsicologico === "neutro" ? "Neutro" : "Reprovado"}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-semibold text-muted-foreground">Idade</label>
                            <DebouncedInput
                              value={c.idade}
                              onChange={(e) => handleSalvarParecer(c.id, "idade", e.target.value)}
                              placeholder="Ex: 28"
                              className="mt-1"
                              disabled={!isCurrentEtapa}
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-muted-foreground">Estado Civil</label>
                            <Select
                              value={c.estadoCivil || ""}
                              onValueChange={(v) => handleSalvarParecer(c.id, "estadoCivil", v)}
                              disabled={!isCurrentEtapa}
                            >
                              <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                              <SelectContent>
                                {ESTADO_CIVIL_OPTIONS.map((ec) => <SelectItem key={ec} value={ec}>{ec}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-muted-foreground">Experiências Anteriores</label>
                          <DebouncedTextarea
                            value={c.experienciasAnteriores}
                            onChange={(e) => handleSalvarParecer(c.id, "experienciasAnteriores", e.target.value)}
                            placeholder="Descreva as experiências anteriores do candidato..."
                            className="mt-1"
                            rows={2}
                            disabled={!isCurrentEtapa}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-muted-foreground">Parecer da Psicóloga</label>
                          <DebouncedTextarea
                            value={c.parecerPsicologo}
                            onChange={(e) => handleSalvarParecer(c.id, "parecerPsicologo", e.target.value)}
                            placeholder="Descreva a avaliação psicológica do candidato..."
                            className="mt-1 min-h-[80px] resize-y"
                            rows={3}
                            disabled={!isCurrentEtapa}
                          />
                        </div>
                        {isCurrentEtapa && c.statusPsicologico === "pendente" && (
                          <div className="flex gap-2 justify-end flex-wrap">
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-amber-600 hover:text-amber-700 border-amber-300"
                              onClick={() => handleAprovacaoExpressa(c)}
                            >
                              <Zap className="h-4 w-4 mr-1" /> Aprovação Expressa
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => handleAprovarEtapa(c, "statusPsicologico", "reprovado")}
                            >
                              <XCircle className="h-4 w-4 mr-1" /> Reprovar
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-blue-600 hover:text-blue-700"
                              onClick={() => {
                                if (!c.parecerPsicologo.trim()) {
                                  toast.error("Preencha o parecer antes de definir o status.");
                                  return;
                                }
                                handleAprovarEtapa(c, "statusPsicologico", "neutro");
                              }}
                            >
                              <MinusCircle className="h-4 w-4 mr-1" /> Neutro
                            </Button>
                            <Button
                              size="sm"
                              className="bg-[hsl(120,30%,35%)] hover:bg-[hsl(120,30%,28%)] text-white"
                              onClick={() => {
                                if (!c.parecerPsicologo.trim()) {
                                  toast.error("Preencha o parecer antes de aprovar.");
                                  return;
                                }
                                handleAprovarEtapa(c, "statusPsicologico", "aprovado");
                              }}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" /> Aprovar
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB: Etapa 2 – Entrevista Técnica */}
          <TabsContent value="agendamento">
            <h2 className="text-lg font-semibold text-foreground mb-1">Agendamento da Entrevista Técnica</h2>
            <p className="text-sm text-muted-foreground mb-4">
              {getEntrevistadores().length > 1 ? "Entrevistadores" : "Entrevistador"}: <strong>{nomesEntrevistadores(getEntrevistadores()) || "não definido no cadastro do cargo"}</strong>. Ao salvar, as mensagens do candidato e de cada entrevistador entram na fila do WhatsApp com a previsão de envio, e a tela é liberada na hora. A confirmação aparece aqui quando cada mensagem sair.
            </p>
            {(resultadoFila?.tipo === "interrompida" || erroLeituraFila) && (
              <p role="alert" className="text-sm text-destructive mb-3">
                {resultadoFila?.tipo === "interrompida" ? resultadoFila.erro : "Não foi possível consultar a confirmação dos envios. Confira sua sessão e retome a fila; não é necessário reagendar."}
              </p>
            )}
            {(haNaFila || resultadoFila?.tipo === "interrompida" || erroLeituraFila) && (
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <Button variant="outline" onClick={retomarFila} disabled={!podeAvaliar}>Retomar envios pendentes</Button>
                <span className="text-xs text-muted-foreground">Mantenha este processo aberto. A retomada não altera o agendamento nem repete mensagens já confirmadas.</span>
              </div>
            )}
            {processo.candidatos.filter((c) => c.etapaAtual === "entrevista_tecnica").length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum candidato aguardando entrevista técnica.</p>
            ) : (
              <div className="grid gap-4">
                {processo.candidatos.filter((c) => c.etapaAtual === "entrevista_tecnica").map((c) => {
                  const a = agenda[c.id] || { data: c.agendamentoData || "", hora: c.agendamentoHora || "", local: c.agendamentoLocal || "" };
                  const set = (k: "data" | "hora" | "local", v: string) => setAgenda((p) => ({ ...p, [c.id]: { ...a, [k]: v } }));
                  const sitCandidato = situacaoEnvio(filaPorId(c.agendamentoFilaCandidatoId), c.agendamentoEnviadoEm);
                  const sitEntrevistador = situacaoEntrevistadores(c);
                  return (
                    <Card key={c.id}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex flex-wrap items-center justify-between gap-2">
                          <span>{c.nome} {c.telefone && <span className="text-muted-foreground font-normal">· {c.telefone}</span>}</span>
                          {sitCandidato.tipo === "enviado" ? (
                            <Badge variant="outline" className={statusBadge.aprovado}>Candidato: WhatsApp enviado em {new Date(sitCandidato.em).toLocaleString("pt-BR")}</Badge>
                          ) : sitCandidato.tipo === "fila" ? (
                            <Badge variant="outline" className={statusBadge.neutro}><Clock className="w-3 h-3 mr-1" />Candidato: na fila — previsão de envio {new Date(sitCandidato.previsao).toLocaleString("pt-BR")}</Badge>
                          ) : sitCandidato.tipo === "falhou" ? (
                            <Badge variant="outline" className={statusBadge.reprovado}>Candidato: não enviado — {sitCandidato.erro}</Badge>
                          ) : c.agendamentoData ? (
                            <Badge variant="outline" className={statusBadge.pendente}>Agendado (não enviado)</Badge>
                          ) : (
                            <Badge variant="outline" className={statusBadge.pendente}>Sem agendamento</Badge>
                          )}
                        </CardTitle>
                        {sitEntrevistador.tipo === "enviado" ? (
                          <p className="text-xs text-muted-foreground">Entrevistador: WhatsApp enviado em {new Date(sitEntrevistador.em).toLocaleString("pt-BR")}. Envio aceito pelo serviço; entrega e leitura não confirmadas.</p>
                        ) : sitEntrevistador.tipo === "fila" ? (
                          <p className="text-xs text-blue-700">Entrevistador: na fila — previsão de envio {new Date(sitEntrevistador.previsao).toLocaleString("pt-BR")}.</p>
                        ) : sitEntrevistador.tipo === "falhou" || c.agendamentoEntrevistadorErro ? (
                          <p className="text-xs text-destructive">Entrevistador não avisado: {sitEntrevistador.tipo === "falhou" ? sitEntrevistador.erro : c.agendamentoEntrevistadorErro}</p>
                        ) : c.agendamentoData ? (
                          <p className="text-xs text-muted-foreground">Entrevistador: envio não confirmado.</p>
                        ) : null}
                      </CardHeader>
                      <CardContent className="grid gap-3 md:grid-cols-[160px_120px_1fr_auto] items-end">
                        <div><label className="text-xs font-medium">Dia</label><Input type="date" value={a.data} onChange={(e) => set("data", e.target.value)} disabled={!podeAvaliar} /></div>
                        <div><label className="text-xs font-medium">Horário</label><Input type="time" value={a.hora} onChange={(e) => set("hora", e.target.value)} disabled={!podeAvaliar} /></div>
                        <div><label className="text-xs font-medium">Local</label><LocalEntrevistaSelect value={a.local} onChange={(v) => set("local", v)} disabled={!podeAvaliar} /></div>
                        <Button onClick={() => salvarAgendamento(c)} disabled={!podeAvaliar || enviandoAgenda === c.id}>
                          <CalendarDays className="w-4 h-4 mr-1" />
                          {enviandoAgenda === c.id ? "Salvando..." : sitCandidato.tipo === "enviado" || sitCandidato.tipo === "fila" ? "Reagendar e reenviar" : "Salvar e enviar WhatsApp"}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="etapa2">
            <h2 className="text-lg font-semibold text-foreground mb-4">Entrevista Técnica</h2>
            {processo.candidatos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Adicione candidatos primeiro.</p>
            ) : (
              <div className="grid gap-4">
                {processo.candidatos.filter((c) => ["entrevista_tecnica", "liberacao", "contratacao"].includes(c.etapaAtual)).length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum candidato avançou para esta etapa ainda.</p>
                ) : (
                  processo.candidatos
                    .filter((c) => ["entrevista_tecnica", "liberacao", "contratacao"].includes(c.etapaAtual))
                    .map((c) => {
                      const isCurrentEtapa = c.etapaAtual === "entrevista_tecnica";
                      const isPast = ["liberacao", "contratacao"].includes(c.etapaAtual);
                      return (
                        <Card key={c.id}>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm flex flex-wrap items-center justify-between gap-2">
                              {c.nome}
                              <Badge variant="outline" className={statusBadge[c.statusTecnico]}>
                                {c.statusTecnico === "pendente" ? "Pendente" : c.statusTecnico === "aprovado" ? "Aprovado" : "Reprovado"}
                              </Badge>
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div>
                              <label className="text-xs font-semibold text-muted-foreground">Nome do Avaliador</label>
                              <DebouncedInput
                                value={c.avaliadorTecnico}
                                onChange={(e) => handleSalvarParecer(c.id, "avaliadorTecnico", e.target.value)}
                                placeholder="Nome do avaliador técnico"
                                className="mt-1"
                                disabled={!isCurrentEtapa}
                              />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-muted-foreground">Parecer Técnico</label>
                              <DebouncedTextarea
                                value={c.parecerTecnico}
                                onChange={(e) => handleSalvarParecer(c.id, "parecerTecnico", e.target.value)}
                                placeholder="Descreva a avaliação técnica do candidato..."
                                className="mt-1"
                                rows={3}
                                disabled={!isCurrentEtapa}
                              />
                            </div>
                            {isCurrentEtapa && c.statusTecnico === "pendente" && (
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                  onClick={() => handleAprovarEtapa(c, "statusTecnico", "reprovado")}
                                >
                                  <XCircle className="h-4 w-4 mr-1" /> Reprovar
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-[hsl(120,30%,35%)] hover:bg-[hsl(120,30%,28%)] text-white"
                                  onClick={() => {
                                    if (!c.parecerTecnico.trim() || !c.avaliadorTecnico.trim()) {
                                      toast.error("Preencha o avaliador e o parecer antes de aprovar.");
                                      return;
                                    }
                                    handleAprovarEtapa(c, "statusTecnico", "aprovado");
                                  }}
                                >
                                  <CheckCircle2 className="h-4 w-4 mr-1" /> Aprovar
                                </Button>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })
                )}
              </div>
            )}
          </TabsContent>

          {/* TAB: Etapa 3 – Liberação */}
          <TabsContent value="etapa3">
            <h2 className="text-lg font-semibold text-foreground mb-4">Liberação para Contratação</h2>
            {processo.candidatos.filter((c) => ["liberacao", "contratacao"].includes(c.etapaAtual)).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum candidato avançou para a etapa de liberação.</p>
            ) : (
              <div className="grid gap-4">
                {processo.candidatos
                  .filter((c) => ["liberacao", "contratacao"].includes(c.etapaAtual))
                  .map((c) => {
                    const isCurrentEtapa = c.etapaAtual === "liberacao";
                    return (
                      <Card key={c.id}>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {c.etapaAtual === "contratacao" && <ShieldCheck className="h-4 w-4 text-emerald-600" />}
                              {c.nome}
                            </div>
                            <Badge variant="outline" className={statusBadge[c.statusLiberacao]}>
                              {c.statusLiberacao === "pendente" ? "Aguardando" : c.statusLiberacao === "aprovado" ? "Liberado" : "Reprovado"}
                            </Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {c.avisoAprovacaoEnviadoEm && (
                            <div className="flex items-start gap-2 text-sm text-primary">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                              <span>Aviso de aprovação enviado por WhatsApp em {new Date(c.avisoAprovacaoEnviadoEm).toLocaleString("pt-BR")}.</span>
                            </div>
                          )}
                          {c.portalEnviadoEm && (
                            <div className="flex items-start gap-2 text-sm text-primary">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                              <span>Link do portal enviado por WhatsApp em {new Date(c.portalEnviadoEm).toLocaleString("pt-BR")}.</span>
                            </div>
                          )}
                          {falhaWhatsappLiberacao[c.id] && (
                            <p className="text-sm text-destructive" role="alert">
                              Envio não confirmado: {falhaWhatsappLiberacao[c.id]}
                            </p>
                          )}
                          {c.etapaAtual === "contratacao" && (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 text-sm text-emerald-800">
                              ✅ Candidato liberado por <strong>{c.liberadoPor}</strong> — pronto para contratação.
                            </div>
                          )}
                          {isCurrentEtapa && c.statusLiberacao === "pendente" && (
                            <div className="flex gap-2 justify-end">
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-emerald-700 hover:text-emerald-800"
                                disabled={enviandoWhatsappLiberacao === c.id}
                                onClick={() => avisarAprovacaoCandidato(c)}
                              >
                                <MessageCircle className="h-4 w-4 mr-1" />
                                {enviandoWhatsappLiberacao === c.id ? "Enviando WhatsApp..." : c.avisoAprovacaoEnviadoEm ? "Reenviar aviso" : "Avisar Aprovação"}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700"
                                onClick={() => handleAprovarEtapa(c, "statusLiberacao", "reprovado")}
                              >
                                <XCircle className="h-4 w-4 mr-1" /> Reprovar
                              </Button>
                              <Button
                                size="sm"
                                className="bg-[hsl(120,30%,35%)] hover:bg-[hsl(120,30%,28%)] text-white"
                                disabled={enviandoWhatsappLiberacao === c.id}
                                onClick={() => handleAprovarEtapa(c, "statusLiberacao", "aprovado")}
                              >
                                <ShieldCheck className="h-4 w-4 mr-1" />
                                {enviandoWhatsappLiberacao === c.id ? "Enviando WhatsApp..." : "Liberar"}
                              </Button>
                            </div>
                          )}
                          {c.statusLiberacao === "aprovado" && (
                            <div className="flex justify-end">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={enviandoWhatsappLiberacao === c.id}
                                onClick={() => enviarLinkPortalCandidato(c)}
                              >
                                <MessageCircle className="h-4 w-4 mr-1" />
                                {enviandoWhatsappLiberacao === c.id ? "Enviando WhatsApp..." : c.portalEnviadoEm ? "Reenviar link por WhatsApp" : "Enviar link por WhatsApp"}
                              </Button>
                            </div>
                          )}

                        </CardContent>
                      </Card>
                    );
                  })}
              </div>
            )}
          </TabsContent>

          {/* TAB: Etapa 4 – Contratação */}
          <TabsContent value="etapa4">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <FileCheck className="h-5 w-5 text-primary" />
              Processo de Contratação
            </h2>
            {processo.candidatos.filter((c) => c.etapaAtual === "contratacao").length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum candidato chegou à etapa de contratação.</p>
            ) : (
              <div className="grid gap-6">
                {processo.candidatos
                  .filter((c) => c.etapaAtual === "contratacao")
                  .map((c) => (
                    <Card key={c.id}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          {c.nome}
                        </CardTitle>
                      </CardHeader>
                        <CardContent className="space-y-6">
                          {c.portalEnviadoEm && (
                            <div className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs flex items-center justify-between gap-2">
                              <span>📲 Link de envio de documentos enviado ao candidato em {new Date(c.portalEnviadoEm).toLocaleString("pt-BR")}</span>
                              {c.lgpdAceite
                                ? <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white">LGPD aceita</Badge>
                                : <Badge variant="outline">Aguardando aceite LGPD</Badge>}
                            </div>
                          )}
                          <ValidacaoAdmissao
                            candidato={c}
                            onExameChange={(patch) =>
                              updateCandidato(processo!.id, c.id, {
                                exameAdmissional: {
                                  ...(c.exameAdmissional || { dataExame: "", resultado: "pendente" as const, observacoes: "" }),
                                  ...patch,
                                },
                              })
                            }
                            onDadosBancariosPrefill={(b) =>
                              updateCandidato(processo!.id, c.id, {
                                dadosBancarios: {
                                  ...(c.dadosBancarios || { banco: "", agencia: "", conta: "", tipoConta: "", pisPasep: "", pix: "" }),
                                  ...b,
                                },
                              })
                            }
                            onValidacaoChange={(data) => { validacaoRef.current[c.id] = data; }}
                          />




                        {/* Finalizar Contratação */}
                        <div className="pt-4 border-t">
                          {c.contratacaoFinalizada ? (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 text-sm text-emerald-800 flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4" />
                              Contratação finalizada — funcionário cadastrado com sucesso.
                            </div>
                          ) : (
                            <Button
                              className="w-full bg-[hsl(120,30%,35%)] hover:bg-[hsl(120,30%,28%)] text-white"
                              onClick={async () => {
                                // Validações
                                const val = validacaoRef.current[c.id];
                                const check = validacaoPodeEfetivar(val?.ficha ?? null, val?.docs ?? []);
                                if (!check.ok) {
                                  toast.error(check.msg);
                                  return;
                                }
                                if (c.exameAdmissional?.resultado !== "apto") {
                                  toast.error("O candidato precisa estar apto no exame admissional.");
                                  return;
                                }

                                // A requisição guarda o nome da unidade; o funcionário é vinculado pelo ID do cliente
                                const clienteId = clienteIdDaUnidade(requisicao?.unidade, clientes);
                                if (!clienteId) {
                                  toast.error("Não foi possível identificar o cliente desta requisição no cadastro de clientes. O funcionário não foi cadastrado.");
                                  return;
                                }

                                // Recupera dados da requisição/processo seletivo
                                const cargoId = requisicao?.cargoId || requisicao?.cargoNome || "";
                                const salario = requisicao?.salarioVaga || "";
                                const toIsoDate = (br?: string) => {
                                  if (!br) return new Date().toISOString().slice(0, 10);
                                  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                                  return m ? `${m[3]}-${m[2]}-${m[1]}` : new Date().toISOString().slice(0, 10);
                                };
                                const dataAdmissao = toIsoDate(c.dataContratacao);

                                // Recupera dados do portal (ficha)
                                const ficha: any = val?.ficha || {};
                                const dp: any = ficha.dados_pessoais || {};
                                const dpDocs: any = dp.documentos || {};
                                const end: any = ficha.endereco || {};
                                const bc: any = ficha.bancarios || {};
                                const deps: any[] = ficha.dependentes || [];
                                const ces: any[] = ficha.contatos_emergencia || [];
                                const uni: any = dp.uniforme || {};
                                const pensao: any = dp.pensao_alimenticia || {};

                                const novoFuncId = await addFuncionario({
                                  ...({} as any),
                                  nome: dp.nome || c.nome,
                                  cargoId,
                                  telefone: dp.telefone || c.telefone || "",
                                  telefoneWhatsapp: dp.telefoneWhatsapp || dp.telefone || c.telefone || "",
                                  email: dp.email || c.email || "",
                                  cpf: dpDocs.cpf || c.cpf || "",
                                  rg: dpDocs.rgNumero || "",
                                  orgaoEmissor: [dpDocs.rgOrgao, dpDocs.rgUf].filter(Boolean).join("/"),
                                  dataNascimento: dp.dataNasc || c.dataNascimento || "",
                                  sexo: dp.sexo || "",
                                  estadoCivil: dp.estadoCivil || "",
                                  nacionalidade: dp.nacionalidade || "Brasileira",
                                  naturalidade: dp.naturalidade || "",
                                  nomeMae: dp.nomeMae || "",
                                  nomePai: dp.nomePai || "",
                                  pcd: !!dp.pcd, tipoPcd: dp.tipoPcd || "",
                                  cep: end.cep || "", logradouro: end.logradouro || "",
                                  numero: end.numero || "", complemento: end.complemento || "",
                                  bairro: end.bairro || "", cidade: end.cidade || "", uf: end.uf || "",
                                  clienteId, dataAdmissao,
                                  dataDemissao: "", tipoContrato: "CLT", salario,
                                  jornadaTrabalho: requisicao?.jornada || "",
                                  ctps: dpDocs.ctpsNumero || "",
                                  serieCtps: dpDocs.ctpsSerie || "",
                                  pis: bc.pisPasep || dpDocs.pisPasep || "",
                                  banco: bc.banco || "", agencia: bc.agencia || "", conta: bc.conta || "",
                                  tipoConta: bc.tipoConta || "Corrente",
                                  chavePix: bc.pix || bc.chavePix || "",
                                  tituloEleitor: dpDocs.tituloEleitor || "",
                                  zonaEleitoral: dpDocs.tituloZona || "",
                                  secaoEleitoral: dpDocs.tituloSecao || "",
                                  cnh: dpDocs.cnhNumero || "",
                                  categoriaCnh: dpDocs.cnhCategoria || "",
                                  validadeCnh: dpDocs.cnhValidade || "",
                                  certificadoReservista: dpDocs.reservistaNumero || "",
                                  conselhoClasse: dpDocs.conselhoClasse || "",
                                  conselhoNumero: dpDocs.conselhoNumero || "",
                                  conselhoDataExpedicao: dpDocs.conselhoDataExpedicao || "",
                                  conselhoUf: dpDocs.conselhoUf || "",
                                  dependentes: deps.map((d: any, i: number) => ({
                                    id: d.id || `dep-${i}`,
                                    nome: d.nome || "",
                                    cpf: d.cpf || "",
                                    dataNascimento: d.dataNascimento || d.data_nasc || d.nascimento || "",
                                    grauParentesco: d.grauParentesco || d.parentesco || "",
                                    anexos: d.anexos || [],
                                    salarioFamilia: !!(d.salarioFamilia ?? d.salario_familia),
                                    incapacidadeTrabalho: !!(d.incapacidadeTrabalho ?? d.incapacidade_trabalho),
                                  })) as any,
                                  contatosEmergencia: ces.map((ct: any) => ({
                                    nome: ct.nome || "",
                                    parentesco: ct.parentesco || ct.grau || "",
                                    telefone: ct.telefone || "",
                                  })) as any,
                                  pensaoAlimenticia: pensao as any,
                                  escolaridade: dp.escolaridade || "",
                                  cursoFormacao: dp.cursoFormacao || dp.curso_formacao || "",
                                  tamanhoCamisa: uni.camisa || "",
                                  tamanhoCalca: uni.calca || "",
                                  tamanhoCalcado: uni.calcado || "",
                                  peso: uni.peso || "",
                                  altura: uni.altura || "",
                                  observacoes: (() => { const l = [
                                    "Dados complementares da ficha do Portal do Candidato:",
                                    dpDocs.rgEmissao && `RG emitido em: ${dpDocs.rgEmissao}`,
                                    (dpDocs.ctpsUf || dpDocs.ctpsEmissao) && `CTPS UF: ${dpDocs.ctpsUf || "—"} | Emissão: ${dpDocs.ctpsEmissao || "—"}`,
                                    dpDocs.cnhPrimeira && `CNH 1ª habilitação: ${dpDocs.cnhPrimeira}`,
                                    dpDocs.reservistaCategoria && `Reservista categoria: ${dpDocs.reservistaCategoria}`,
                                    dpDocs.passaporteNumero && `Passaporte: ${dpDocs.passaporteNumero} (validade ${dpDocs.passaporteValidade || "—"})`,
                                    dpDocs.certidaoNumero && `Certidão (${dpDocs.certidaoTipo || "—"}): ${dpDocs.certidaoNumero} — emissão ${dpDocs.certidaoEmissao || "—"}`,
                                    ficha.observacoes_rh && `Observações do RH: ${ficha.observacoes_rh}`,
                                  ].filter(Boolean); return l.length > 1 ? l.join("\n") : ""; })(),
                                  status: "Ativo" as const,
                                  foto: dp.foto ? await reduzirFoto(dp.foto) : "",
                                });

                                // Sem o cadastro gravado a contratação não é dada como finalizada
                                if (!novoFuncId) {
                                  toast.error("O funcionário não foi cadastrado; a contratação continua em aberto. Tente novamente.");
                                  return;
                                }

                                // Promove credencial do portal (candidato → funcionário) e avisa por WhatsApp
                                const cpfNorm = String(dpDocs.cpf || c.cpf || "").replace(/\D/g, "");
                                if (novoFuncId && cpfNorm.length === 11) {
                                  try {
                                    const { portalCall } = await import("@/lib/portalClient");
                                    await portalCall("admin-promover-funcionario", { cpf: cpfNorm, funcionario_id: novoFuncId });
                                  } catch (err) {
                                    console.warn("Falha ao promover credencial do portal:", err);
                                  }

                                  const tel = dp.telefoneWhatsapp || dp.telefone || c.telefone || "";
                                  if (tel) {
                                    const nomeCand = dp.nome || c.nome;
                                    const msg = `Olá ${nomeCand}! 🎉\n\nSua contratação na LASANT foi concluída com sucesso.\n\nA partir de agora você pode acessar o *Portal do Colaborador* com o mesmo CPF e senha que já cadastrou:\n\n👉 https://app.lasant.com.br/portal\n\nPor lá você terá acesso a: holerites, férias, documentos, EPIs, treinamentos, avisos internos e canal direto com o RH.\n\nBem-vindo(a) à equipe!`;
                                    enviarWhatsApp(tel, msg).catch(() => {});
                                  }
                                }

                                updateCandidato(processo!.id, c.id, { contratacaoFinalizada: true });
                                if (requisicaoId) {
                                  updateStatus(requisicaoId, "Concluída");
                                }
                                toast.success(`${c.nome} foi cadastrado como funcionário e recebeu o acesso ao portal por WhatsApp!`);
                              }}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-2" />
                              Finalizar Contratação
                            </Button>

                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Dialog: Adicionar Candidato */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo Candidato</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Nome *</label>
                <Input
                  value={newCandidato.nome}
                  onChange={(e) => setNewCandidato((p) => ({ ...p, nome: e.target.value }))}
                  placeholder="Nome completo"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">E-mail</label>
                <Input
                  value={newCandidato.email}
                  onChange={(e) => setNewCandidato((p) => ({ ...p, email: e.target.value }))}
                  placeholder="email@exemplo.com"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Telefone</label>
                <Input
                  value={newCandidato.telefone}
                  onChange={(e) => setNewCandidato((p) => ({ ...p, telefone: e.target.value }))}
                  placeholder="+55 (00) 00000-0000"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">CPF *</label>
                  <Input
                    value={newCandidato.cpf}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, "").slice(0, 11);
                      const masked = d
                        .replace(/(\d{3})(\d)/, "$1.$2")
                        .replace(/(\d{3})(\d)/, "$1.$2")
                        .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
                      setNewCandidato((p) => ({ ...p, cpf: masked }));
                    }}
                    placeholder="000.000.000-00"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Data de Nascimento *</label>
                  <Input
                    type="date"
                    value={newCandidato.dataNascimento}
                    onChange={(e) => setNewCandidato((p) => ({ ...p, dataNascimento: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Anexos (máx. 2MB cada)</label>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-1 w-full gap-1"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-4 w-4" /> Anexar arquivos
                </Button>
                {anexos.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {anexos.map((a, i) => (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-xs">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <FileText className="h-3.5 w-3.5" />
                          <span className="truncate max-w-[200px]">{a.nome}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setAnexos((prev) => prev.filter((_, idx) => idx !== i))}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancelar</Button>
              </DialogClose>
              <Button onClick={handleAddCandidato}>Adicionar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: Editar Candidato */}
        <Dialog open={!!editingCandidato} onOpenChange={(open) => !open && setEditingCandidato(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar Candidato</DialogTitle>
            </DialogHeader>
            {editingCandidato && (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Nome *</label>
                  <Input
                    value={editingCandidato.nome}
                    onChange={(e) => setEditingCandidato((p) => p ? { ...p, nome: e.target.value } : p)}
                    placeholder="Nome completo"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">E-mail</label>
                  <Input
                    value={editingCandidato.email}
                    onChange={(e) => setEditingCandidato((p) => p ? { ...p, email: e.target.value } : p)}
                    placeholder="email@exemplo.com"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Telefone</label>
                  <Input
                    value={editingCandidato.telefone}
                    onChange={(e) => setEditingCandidato((p) => p ? { ...p, telefone: e.target.value } : p)}
                    placeholder="+55 (00) 00000-0000"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">CPF *</label>
                    <Input
                      value={editingCandidato.cpf || ""}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, "").slice(0, 11);
                        const masked = d
                          .replace(/^(\d{3})(\d)/, "$1.$2")
                          .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
                          .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
                        setEditingCandidato((p) => p ? { ...p, cpf: masked } : p);
                      }}
                      placeholder="000.000.000-00"
                      maxLength={14}
                      inputMode="numeric"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Data de Nascimento *</label>
                    <Input
                      type="date"
                      value={editingCandidato.dataNascimento || ""}
                      onChange={(e) => setEditingCandidato((p) => p ? { ...p, dataNascimento: e.target.value } : p)}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Anexos</label>
                  <input
                    type="file"
                    ref={editFileInputRef}
                    onChange={handleEditFileChange}
                    multiple
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-1 w-full gap-1"
                    onClick={() => editFileInputRef.current?.click()}
                  >
                    <Paperclip className="h-4 w-4" /> Anexar arquivos
                  </Button>
                  {editingCandidato.anexos && editingCandidato.anexos.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {editingCandidato.anexos.map((a, i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-xs">
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <FileText className="h-3.5 w-3.5" />
                            <span className="truncate max-w-[200px]">{a.nome}</span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => setEditingCandidato((p) => p ? { ...p, anexos: p.anexos.filter((_, idx) => idx !== i) } : p)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancelar</Button>
              </DialogClose>
              <Button onClick={handleSaveEdit}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default ProcessoSeletivoPage;
