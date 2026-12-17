import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Gift, QrCode, FileDown, Sheet, Trash2, CheckCircle2, XCircle, AlertTriangle, Send, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFuncionarios } from "@/contexts/FuncionariosContext";
import { useClientes } from "@/contexts/ClientesContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePermissao } from "@/hooks/usePermissao";
import LeitorCodigoDialog from "@/components/LeitorCodigoDialog";
import { codigoDoQr, formatarRetiradaKit, horarioRetiradaKitValido, gerarPdfCartoesCesta, diaBrasiliaCesta, validadeQrCesta, novosFuncionariosCesta, pendentesCestaPorCliente, opcoesClientesCesta, clienteCestaSelecionado, podeExcluirCartaoCesta, type CartaoCesta } from "@/lib/cestaNatal";
import { telefoneWhatsappCesta, intervaloCampanhaCestaSegundos, type ResultadoEnvioCesta } from "@/lib/cestaWhatsapp";
import { enviarCartaoCesta } from "@/lib/cestaWhatsapp.functions";
import { enviarCartoesAoPortal } from "@/lib/cestaPortal.functions";
import { cartoesSelecionadosPortal } from "@/lib/cestaPortal";
import PaginationControls, { paginate } from "@/components/PaginationControls";
import BuscaSelect from "@/components/BuscaSelect";
import BuscaMultiSelect from "@/components/BuscaMultiSelect";

interface Linha { id: string; funcionario_id: string; codigo: string; controle: number; data_retirada: string | null; hora_retirada?: string | null; local_retirada?: string | null; retirado_em: string | null; entregue_por_nome: string | null; }
interface Resultado { status: "ok" | "ja_retirada" | "invalido" | "sem_permissao" | "expirado" | "fora_do_dia" | "sem_data"; nome?: string; controle?: number; retirado_em?: string; entregue_por?: string | null; data_retirada?: string | null; }

const db = supabase as unknown as { from: (t: string) => any; rpc: (f: string, a: Record<string, unknown>) => any };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fmtData = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR") : "—");
const fmtHora = (d: string | null | undefined) => (d ? new Date(d).toLocaleString("pt-BR") : "—");

export default function CestaNatal() {
  const { funcionarios } = useFuncionarios();
  const { clientes } = useClientes();
  const { isDiretor } = usePermissao();
  const [campanha, setCampanha] = useState(`Natal ${new Date().getFullYear()}`);
  const [dataRetirada, setDataRetirada] = useState("");
  const [horaRetirada, setHoraRetirada] = useState("");
  const [localRetirada, setLocalRetirada] = useState("");
  const [hoje, setHoje] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [clientesFiltro, setClientesFiltro] = useState<string[]>([]);
  const [situacao, setSituacao] = useState<"todas" | "retiradas" | "pendentes">("todas");
  const [ocupado, setOcupado] = useState(false);
  const [leitor, setLeitor] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const enviarCartao = useServerFn(enviarCartaoCesta);
  const enviarAoPortal = useServerFn(enviarCartoesAoPortal);
  const queryClient = useQueryClient();
  const publicacaoPortal = useMutation({
    mutationFn: enviarAoPortal,
    onSuccess: ({ quantidade }) => {
      toast.success(`${quantidade} cartão(ões) disponibilizado(s) no Portal de RH.`);
      void queryClient.invalidateQueries({ queryKey: ["portal-campanha"] });
      void carregar();
    },
    onError: () => toast.error("Não foi possível enviar os cartões ao portal. Nenhum WhatsApp foi enviado."),
  });
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState<Linha[]>([]);
  const [envioAberto, setEnvioAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultadosEnvio, setResultadosEnvio] = useState<Record<string, ResultadoEnvioCesta>>({});
  const pararEnvio = useRef(false);
  useEffect(() => { setSelecionados(new Set()); setResultadosEnvio({}); }, [campanha]);
  useEffect(() => () => { pararEnvio.current = true; }, []);
  useEffect(() => { const atualizar = () => setHoje(diaBrasiliaCesta()); atualizar(); const timer = window.setInterval(atualizar, 60000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { setPagina(1); }, [campanha, busca, clientesFiltro, situacao]);

  const carregar = useCallback(async () => {
    const todas: Linha[] = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await db.from("cestas_natal").select("id,funcionario_id,codigo,controle,data_retirada,hora_retirada,local_retirada,retirado_em,entregue_por_nome").eq("campanha", campanha.trim()).order("controle").range(de, de + 999);
      if (error) { toast.error("Não foi possível carregar os cartões."); return; }
      todas.push(...(data as Linha[]));
      if ((data as Linha[]).length < 1000) break;
    }
    setLinhas(todas);
  }, [campanha]);
  useEffect(() => { void carregar(); }, [carregar]);

  const funcMap = useMemo(() => new Map(funcionarios.map((f) => [f.id, f])), [funcionarios]);
  const cliMap = useMemo(() => new Map(clientes.map((c) => [c.id, c.nome])), [clientes]);
  const localDe = (fid: string) => cliMap.get(funcMap.get(fid)?.clienteId ?? "") ?? "—";

  const filtradas = useMemo(() => linhas.filter((l) => {
    const f = funcMap.get(l.funcionario_id);
    if (!clienteCestaSelecionado(f?.clienteId, clientesFiltro)) return false;
    if (situacao === "retiradas" && !l.retirado_em) return false;
    if (situacao === "pendentes" && l.retirado_em) return false;
    if (busca && !norm(`${f?.nome ?? ""} ${f?.cpf ?? ""} ${l.controle}`).includes(norm(busca))) return false;
    return true;
  }).sort((a, b) => (funcMap.get(a.funcionario_id)?.nome ?? "").localeCompare(funcMap.get(b.funcionario_id)?.nome ?? "", "pt-BR")), [linhas, funcMap, clientesFiltro, situacao, busca]);

  const retiradas = linhas.filter((l) => l.retirado_em).length;
  const { paginated: linhasDaPagina, safePage } = paginate(filtradas, pagina, 20);
  const elegiveis = filtradas;
  const todosSelecionados = elegiveis.length > 0 && elegiveis.every(l => selecionados.has(l.id));
  const selecionadasNoFiltro = cartoesSelecionadosPortal(filtradas, selecionados);
  function prepararEnvio(cartoes: Linha[]) {
    cartoes = cartoes.filter(l => telefoneWhatsappCesta(funcMap.get(l.funcionario_id)?.telefoneWhatsapp));
    if (!cartoes.length) { toast.info("Selecione ao menos um funcionário com WhatsApp cadastrado."); return; }
    setLote(cartoes); setResultadosEnvio({}); setEnvioAberto(true);
  }
  async function enviarLote() {
    pararEnvio.current = false; setEnviando(true); setOcupado(true);
    let mensagem = 0;
    for (const l of lote) {
      if (pararEnvio.current) break;
      // Each card is two messages: orientation (waited here) and the card (waited on the server).
      const fim = Date.now() + intervaloCampanhaCestaSegundos(mensagem) * 1000;
      while (!pararEnvio.current && Date.now() < fim) await new Promise(r => setTimeout(r, Math.min(1000, fim - Date.now())));
      if (pararEnvio.current) break;
      const esperaCartaoSegundos = intervaloCampanhaCestaSegundos(mensagem + 1);
      mensagem += 2;
      let retorno: ResultadoEnvioCesta;
      try { retorno = await enviarCartao({ data: { cartaoId: l.id, esperaCartaoSegundos } }); }
      catch (e) { retorno = { status: "incerto", mensagem: `${e instanceof Error ? e.message : "Não foi possível confirmar o envio."} Confira o WhatsApp antes de reenviar.` }; }
      setResultadosEnvio(anteriores => ({ ...anteriores, [l.id]: retorno }));
      if (retorno.status === "aceito") setSelecionados(anteriores => { const novos = new Set(anteriores); novos.delete(l.id); return novos; });
    }
    setEnviando(false); setOcupado(false);
  }
  const opcoesCliente = useMemo(() => opcoesClientesCesta(clientes), [clientes]);
  const pendentesDosClientes = pendentesCestaPorCliente(linhas, funcMap, clientesFiltro);
  const descricaoClientesSelecionados = clientesFiltro.length === 0
    ? "todos os clientes acessíveis"
    : clientesFiltro.length === 1
      ? cliMap.get(clientesFiltro[0] ?? "") ?? "o cliente selecionado"
      : `${clientesFiltro.length} clientes selecionados`;
  useEffect(() => {
    setClientesFiltro(atuais => {
      const permitidos = new Set(opcoesCliente.map(opcao => opcao.id).filter(Boolean));
      const validos = atuais.filter(id => permitidos.has(id));
      return validos.length === atuais.length ? atuais : validos;
    });
  }, [opcoesCliente]);

  function dataValida() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataRetirada) || dataRetirada < diaBrasiliaCesta()) {
      toast.error("Informe uma data de retirada atual ou futura. O QR só será válido nesse dia."); return false;
    }
    if (!horarioRetiradaKitValido(horaRetirada)) { toast.error("Informe o horário de retirada do kit (horário de Brasília)."); return false; }
    return true;
  }

  function nomeLocalRetirada() { return localRetirada ? (cliMap.get(localRetirada) ?? null) : null; }

  async function gerar() {
    if (!campanha.trim()) { toast.error("Informe o nome da campanha."); return; }
    if (!dataValida()) return;
    const novos = novosFuncionariosCesta(funcionarios, linhas, clientesFiltro);
    if (!novos.length) { toast.info(`Nenhum novo funcionário ativo em ${descricaoClientesSelecionados}. Para renovar cartões existentes, use Regenerar QR dos pendentes.`); return; }
    setOcupado(true);
    try {
      for (let i = 0; i < novos.length; i += 500) {
        const lote = novos.slice(i, i + 500).map((f) => ({ campanha: campanha.trim(), funcionario_id: f.id, data_retirada: dataRetirada, hora_retirada: horaRetirada, local_retirada: nomeLocalRetirada() }));
        const { error } = await db.from("cestas_natal").upsert(lote, { onConflict: "campanha,funcionario_id", ignoreDuplicates: true });
        if (error) throw error;
      }
      toast.success(`${novos.length} cartões gerados.`);
      await carregar();
    } catch { toast.error("Não foi possível gerar os cartões."); } finally { setOcupado(false); }
  }

  async function atualizarData() {
    if (!dataValida()) return;
    const ids = pendentesDosClientes.map(l => l.id);
    if (!ids.length) return;
    if (!window.confirm(`Regenerar ${ids.length} cartões pendentes de ${descricaoClientesSelecionados} para ${formatarRetiradaKit(dataRetirada, horaRetirada)}? Os QR Codes anteriores deixarão de funcionar. Cartões já retirados serão preservados. Baixe ou envie os novos cartões após concluir.`)) return;
    setOcupado(true);
    for (let i = 0; i < ids.length; i += 300) {
      const { error } = await db.from("cestas_natal").update({ data_retirada: dataRetirada, hora_retirada: horaRetirada, ...(localRetirada ? { local_retirada: nomeLocalRetirada() } : {}) }).in("id", ids.slice(i, i + 300)).is("retirado_em", null);
      if (error) { toast.error("Não foi possível renovar todos os cartões. Atualize a lista antes de baixar ou enviar."); setOcupado(false); await carregar(); return; }
    }
    toast.success("QR Codes regenerados. Baixe ou envie os novos cartões; os anteriores não são mais válidos.");
    setSelecionados(new Set());
    setOcupado(false); await carregar();
  }

  async function excluirLista() {
    const pendentes = linhas.filter((l) => isDiretor || !l.retirado_em).map((l) => l.id);
    if (!pendentes.length) { toast.info("Não há cartões pendentes para excluir."); return; }
    const aviso = !retiradas ? "" : isDiretor ? `\n\nAtenção: ${retiradas} registros de cestas já entregues também serão excluídos.` : `\n\n${retiradas} cartões já retirados serão mantidos como registro.`;
    if (!window.confirm(`Excluir ${pendentes.length} cartões da campanha "${campanha.trim()}"? Os cartões impressos deixarão de valer.${aviso}`)) return;
    setOcupado(true);
    for (let i = 0; i < pendentes.length; i += 300) {
      const { error } = await db.from("cestas_natal").delete().in("id", pendentes.slice(i, i + 300));
      if (error) { toast.error("Não foi possível excluir a lista."); setOcupado(false); await carregar(); return; }
    }
    toast.success("Lista da campanha excluída.");
    setOcupado(false); await carregar();
  }

  async function mudarLocalRetirada(l: Linha, clienteId: string) {
    const nome = cliMap.get(clienteId);
    if (!nome || l.retirado_em) return;
    const { data, error } = await db.from("cestas_natal").update({ local_retirada: nome }).eq("id", l.id).is("retirado_em", null).select("id");
    if (error || !data?.length) { toast.error("Não foi possível alterar: o cartão pode já ter sido retirado."); await carregar(); return; }
    setLinhas(atual => atual.map(x => x.id === l.id ? { ...x, local_retirada: nome } : x));
    toast.success("Local de retirada alterado. Baixe ou envie o cartão novamente.");
  }

  async function excluirCartao(l: Linha) {
    if (ocupado || publicacaoPortal.isPending || !podeExcluirCartaoCesta(l.retirado_em, isDiretor)) return;
    const objeto = l.retirado_em ? "o registro de entrega" : "o cartão pendente";
    if (!window.confirm(`Excluir ${objeto} de ${funcMap.get(l.funcionario_id)?.nome ?? "colaborador"} (controle ${l.controle})? O cartão impresso e seu QR Code deixarão de valer.`)) return;
    setOcupado(true);
    try {
      let exclusao = db.from("cestas_natal").delete().eq("id", l.id);
      if (!isDiretor) exclusao = exclusao.is("retirado_em", null);
      const { data, error } = await exclusao.select("id");
      if (error || !data?.length) {
        toast.error("Não foi possível excluir o cartão. Ele pode já ter sido retirado ou seu acesso pode ter mudado.");
        await carregar();
        return;
      }
      setSelecionados(anteriores => { const novos = new Set(anteriores); novos.delete(l.id); return novos; });
      toast.success(l.retirado_em ? "Registro de entrega excluído." : "Cartão pendente excluído.");
      await carregar();
    } catch {
      toast.error("Não foi possível excluir o cartão. Atualize a lista antes de tentar novamente.");
    } finally { setOcupado(false); }
  }

  async function baixarPdf() {
    const cartoes: CartaoCesta[] = filtradas.map((l) => ({ codigo: l.codigo, controle: l.controle, nome: funcMap.get(l.funcionario_id)?.nome ?? "—", cpf: funcMap.get(l.funcionario_id)?.cpf ?? "", local: localDe(l.funcionario_id), localRetirada: l.local_retirada ?? "", dataRetirada: formatarRetiradaKit(l.data_retirada, l.hora_retirada) }));
    if (!cartoes.length) { toast.info("Nenhum cartão no filtro atual."); return; }
    setOcupado(true);
    try { await gerarPdfCartoesCesta(cartoes, campanha.trim()); } catch { toast.error("Não foi possível gerar o PDF."); } finally { setOcupado(false); }
  }

  async function baixarExcel() {
    const XLSX = await import("xlsx");
    const dados = filtradas.map((l) => { const f = funcMap.get(l.funcionario_id); return { Controle: l.controle, Colaborador: f?.nome ?? "", CPF: f?.cpf ?? "", "Local de trabalho": localDe(l.funcionario_id), "Local de retirada": l.local_retirada ?? "", "Data de retirada": fmtData(l.data_retirada), "Horário de retirada": l.hora_retirada?.slice(0, 5) ?? "", Situação: l.retirado_em ? "Retirada" : "Pendente", "Retirada em": l.retirado_em ? fmtHora(l.retirado_em) : "", "Entregue por": l.entregue_por_nome ?? "" }; });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dados), "Cestas");
    XLSX.writeFile(wb, `cestas-${campanha.trim().replace(/\s+/g, "-")}.xlsx`);
  }

  async function lido(texto: string) {
    const codigo = codigoDoQr(texto);
    if (!codigo) { setResultado({ status: "invalido" }); return; }
    const { data, error } = await db.rpc("registrar_retirada_cesta", { _codigo: codigo });
    if (error) { toast.error("Não foi possível registrar a retirada."); return; }
    setResultado(data as Resultado);
    void carregar();
  }

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Gift className="h-6 w-6 text-primary" /><h1 className="text-2xl font-semibold">Cesta de Natal</h1></div>
        <Button size="lg" onClick={() => setLeitor(true)}><QrCode className="mr-2 h-5 w-5" />Ler cartão</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Cartões</p><p className="text-2xl font-bold">{linhas.length}</p></div>
        <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Retiradas</p><p className="text-2xl font-bold text-green-600">{retiradas}</p></div>
        <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Pendentes</p><p className="text-2xl font-bold text-amber-600">{linhas.length - retiradas}</p></div>
      </div>

      <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-3 sm:items-end">
        <div><Label htmlFor="campanha">Campanha</Label><Input id="campanha" disabled={enviando} value={campanha} onChange={(e) => setCampanha(e.target.value)} /></div>
        <div><Label>Clientes para gerar e filtrar</Label><BuscaMultiSelect label="Clientes para gerar e filtrar" values={clientesFiltro} onValuesChange={setClientesFiltro} options={opcoesCliente} disabled={ocupado} placeholder="Todos os clientes acessíveis" placeholderBusca="Buscar por código, nome, nome fantasia ou CNPJ..." /></div>
        <div><Label>Local de retirada</Label><BuscaSelect label="Local de retirada" value={localRetirada} onValueChange={setLocalRetirada} options={opcoesCliente.filter(o => o.id)} disabled={ocupado} placeholder="Selecione o cliente de retirada" placeholderBusca="Buscar cliente..." /></div>
        <div><Label htmlFor="data-retirada">Data de retirada do kit</Label><Input id="data-retirada" type="date" min={hoje} disabled={ocupado} value={dataRetirada} onChange={(e) => setDataRetirada(e.target.value)} /></div>
        <div><Label htmlFor="hora-retirada">Horário de retirada do kit (Brasília)</Label><Input id="hora-retirada" type="time" required disabled={ocupado} value={horaRetirada} onChange={(e) => setHoraRetirada(e.target.value)} /></div>
        <Button onClick={gerar} disabled={ocupado}>{clientesFiltro.length ? "Gerar cartões dos ativos dos clientes" : "Gerar cartões dos ativos"}</Button>
        <Button variant="outline" onClick={atualizarData} disabled={ocupado || !pendentesDosClientes.length}>Regenerar QR dos pendentes ({pendentesDosClientes.length})</Button>
        <Button variant="destructive" onClick={excluirLista} disabled={ocupado || !linhas.length}><Trash2 className="mr-2 h-4 w-4" />Excluir lista</Button>
        <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">Geração e regeneração respeitam os clientes selecionados. O horário informado aparece nos cartões. O QR Code funciona somente no dia da retirada, das 00h às 23h59 (horário de Brasília). Após vencer, gere um novo QR e envie ou imprima o novo cartão. Excluir lista remove a campanha inteira, conforme sua permissão.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Pesquisar nome, CPF ou controle..." value={busca} onChange={(e) => setBusca(e.target.value)} className="w-full sm:w-72" />
        <select aria-label="Situação" className="h-10 rounded-md border bg-background px-2 text-sm" value={situacao} onChange={(e) => setSituacao(e.target.value as typeof situacao)}>
          <option value="todas">Todas</option><option value="pendentes">Pendentes</option><option value="retiradas">Retiradas</option>
        </select>
        <Button variant="outline" onClick={baixarPdf} disabled={ocupado}><FileDown className="mr-2 h-4 w-4" />Cartões PDF ({filtradas.length})</Button>
        <Button variant="outline" onClick={baixarExcel}><Sheet className="mr-2 h-4 w-4" />Excel</Button>
        <Button variant="outline" disabled={ocupado || publicacaoPortal.isPending || !selecionadasNoFiltro.length} onClick={() => publicacaoPortal.mutate({ data: { cartaoIds: selecionadasNoFiltro.map(l => l.id) } })}>
          {publicacaoPortal.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Gift className="mr-2 h-4 w-4" />}Enviar ao Portal ({selecionadasNoFiltro.length})
        </Button>
        <Button onClick={() => prepararEnvio(selecionadasNoFiltro)} disabled={ocupado || !selecionadasNoFiltro.length}><Send className="mr-2 h-4 w-4" />Enviar WhatsApp ({selecionadasNoFiltro.length})</Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted"><tr><th className="p-2"><Checkbox aria-label="Selecionar todos no filtro" disabled={ocupado || publicacaoPortal.isPending || !elegiveis.length} checked={todosSelecionados} onCheckedChange={v => setSelecionados(anteriores => { const novos = new Set(anteriores); for (const l of elegiveis) { if (v === true) novos.add(l.id); else novos.delete(l.id); } return novos; })} /></th><th className="p-2 text-left">Controle</th><th className="p-2 text-left">Colaborador</th><th className="p-2 text-left">Local de trabalho</th><th className="p-2 text-left">Local de retirada</th><th className="p-2 text-left">Data de retirada</th><th className="p-2 text-left">Situação</th><th className="p-2 text-left">Entregue por</th><th className="p-2 text-left">WhatsApp</th><th className="p-2 text-left">Ações</th></tr></thead>
          <tbody>
            {linhasDaPagina.map((l) => (
              <tr key={l.id} className="border-t">
                <td className="p-2"><Checkbox aria-label={`Selecionar ${funcMap.get(l.funcionario_id)?.nome ?? l.controle}`} checked={selecionados.has(l.id)} disabled={ocupado || publicacaoPortal.isPending} onCheckedChange={v => setSelecionados(anteriores => { const novos = new Set(anteriores); if (v === true) novos.add(l.id); else novos.delete(l.id); return novos; })} /></td>
                <td className="p-2">{l.controle}</td>
                <td className="p-2">{funcMap.get(l.funcionario_id)?.nome ?? "—"}</td>
                <td className="p-2">{localDe(l.funcionario_id)}</td>
                <td className="p-2 min-w-48">{l.retirado_em ? (l.local_retirada ?? "—") : <BuscaSelect label={`Local de retirada de ${funcMap.get(l.funcionario_id)?.nome ?? l.controle}`} value={opcoesCliente.find(o => o.id && cliMap.get(o.id) === l.local_retirada)?.id ?? ""} onValueChange={(id) => void mudarLocalRetirada(l, id)} options={opcoesCliente.filter(o => o.id)} disabled={ocupado} placeholder={l.local_retirada ?? "Selecionar"} placeholderBusca="Buscar cliente..." />}</td>
                <td className="p-2"><p>{formatarRetiradaKit(l.data_retirada, l.hora_retirada)}</p>{!l.retirado_em && hoje && <p className={`text-xs ${validadeQrCesta(l.data_retirada, hoje) === "expirado" || !l.data_retirada ? "text-destructive" : "text-muted-foreground"}`}>{({ valido: "QR válido hoje", fora_do_dia: "QR aguardando o dia da retirada", expirado: "QR vencido — regenerar", sem_data: "Sem validade — regenerar" })[validadeQrCesta(l.data_retirada, hoje)]}</p>}</td>
                <td className="p-2">{l.retirado_em ? <span className="text-green-700">Retirada em {fmtHora(l.retirado_em)}</span> : <span className="text-amber-700">Pendente</span>}</td>
                <td className="p-2">{l.entregue_por_nome ?? "—"}</td>
                <td className="p-2">{telefoneWhatsappCesta(funcMap.get(l.funcionario_id)?.telefoneWhatsapp) ? <div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs">{funcMap.get(l.funcionario_id)?.telefoneWhatsapp}</span><Button size="icon" variant="outline" title="Enviar cartão por WhatsApp" aria-label={`Enviar cartão de ${funcMap.get(l.funcionario_id)?.nome ?? l.controle}`} disabled={ocupado} onClick={() => prepararEnvio([l])}><Send className="h-4 w-4" /></Button></div> : <span className="text-xs text-muted-foreground">Sem WhatsApp válido</span>}</td>
                <td className="p-2">{podeExcluirCartaoCesta(l.retirado_em, isDiretor) && <Button size="icon" variant="ghost" title={l.retirado_em ? "Excluir entrega" : "Excluir cartão pendente"} aria-label={`Excluir cartão de ${funcMap.get(l.funcionario_id)?.nome ?? l.controle}`} disabled={ocupado || publicacaoPortal.isPending} onClick={() => void excluirCartao(l)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}</td>
              </tr>
            ))}
            {!filtradas.length && <tr><td colSpan={10} className="p-6 text-center text-muted-foreground">Nenhum cartão. Clique em "Gerar cartões dos ativos".</td></tr>}
          </tbody>
        </table>
      </div>
      <PaginationControls currentPage={safePage} totalItems={filtradas.length} onPageChange={setPagina} pageSize={20} />

      <LeitorCodigoDialog open={leitor} onOpenChange={setLeitor} onLido={(t) => void lido(t)} />
      <Dialog open={envioAberto} onOpenChange={v => { if (!enviando) setEnvioAberto(v); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Enviar cartões por WhatsApp</DialogTitle></DialogHeader>
          <p className="text-sm">{lote.length} cartão(ões) · {Object.keys(resultadosEnvio).length} processado(s)</p>
          <p className="text-xs text-muted-foreground">Para reduzir o risco de bloqueio, as mensagens saem em grupos de 3, com 12 a 36 segundos entre elas e 10 segundos entre grupos; a cada 24 cartões há uma pausa de 8 minutos. Mantenha esta janela aberta durante o lote.</p>
          <p className="text-xs text-muted-foreground">Cada envio manda primeiro a mensagem de orientação da campanha e depois o cartão em PDF.</p>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {lote.map(l => <div key={l.id} className="border-b pb-2"><p className="break-words font-medium">{funcMap.get(l.funcionario_id)?.nome ?? "—"}</p><p className="text-xs text-muted-foreground">Controle {l.controle} · {funcMap.get(l.funcionario_id)?.telefoneWhatsapp}</p>{resultadosEnvio[l.id] && <p className={`mt-1 text-sm ${resultadosEnvio[l.id]?.status === "falhou" ? "text-destructive" : "text-muted-foreground"}`}>{resultadosEnvio[l.id]?.mensagem}</p>}</div>)}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {enviando ? <Button variant="outline" onClick={() => { pararEnvio.current = true; }}>Interromper após o cartão atual</Button> : <Button variant="outline" onClick={() => setEnvioAberto(false)}>Fechar</Button>}
            <Button onClick={() => void enviarLote()} disabled={enviando || Object.keys(resultadosEnvio).length > 0}>{enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}{enviando ? "Enviando…" : "Confirmar envio"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resultado} onOpenChange={(v) => !v && setResultado(null)}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader><DialogTitle>Retirada da cesta</DialogTitle></DialogHeader>
          {resultado?.status === "ok" && <div className="space-y-2"><CheckCircle2 className="mx-auto h-16 w-16 text-green-600" /><p className="text-lg font-semibold">Retirada registrada</p><p>{resultado.nome}</p><p className="text-sm text-muted-foreground">Controle {resultado.controle} · {fmtHora(resultado.retirado_em)}</p></div>}
          {resultado?.status === "ja_retirada" && <div className="space-y-2"><AlertTriangle className="mx-auto h-16 w-16 text-amber-600" /><p className="text-lg font-semibold">Cesta já retirada</p><p>{resultado.nome}</p><p className="text-sm text-muted-foreground">Em {fmtHora(resultado.retirado_em)}{resultado.entregue_por ? ` por ${resultado.entregue_por}` : ""}</p></div>}
          {(resultado?.status === "invalido" || resultado?.status === "sem_permissao") && <div className="space-y-2"><XCircle className="mx-auto h-16 w-16 text-destructive" /><p className="text-lg font-semibold">{resultado.status === "invalido" ? "Cartão não reconhecido" : "Sem permissão para registrar"}</p></div>}
          {(resultado?.status === "expirado" || resultado?.status === "fora_do_dia" || resultado?.status === "sem_data") && <div className="space-y-2"><XCircle className="mx-auto h-16 w-16 text-destructive" /><p className="text-lg font-semibold">{resultado.status === "expirado" ? "QR Code vencido" : resultado.status === "sem_data" ? "Cartão sem data de validade" : "Ainda não é o dia da retirada"}</p><p className="text-sm">{resultado.status === "fora_do_dia" ? `Este cartão só funciona em ${fmtData(resultado.data_retirada ?? null)} (horário de Brasília).` : "Nenhuma retirada foi registrada. Gere um novo QR Code com a nova data e utilize o novo cartão."}</p></div>}
          <Button onClick={() => { setResultado(null); setLeitor(true); }}>Ler próximo cartão</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
