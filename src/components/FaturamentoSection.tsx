import { lerArquivoBase64 } from "@/lib/compressFile";
import { useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { registrarPagamentoFaturamento } from "@/lib/pagamentoFaturamento.functions";
import { dataCreditoSchema } from "@/lib/pagamentoFaturamento";
import { lerComprovante } from "@/lib/comprovantesPagamento";
import { CampoComprovantesPagamento, ListaComprovantesPagamento } from "@/components/financeiro/ComprovantesPagamento";
import { Plus, Trash2, Upload, FileText, X, Lock, FileDown, Receipt } from "lucide-react";
import type { Cliente, Contrato, Faturamento } from "@/contexts/ClientesContext";
import { DoubleConfirmDelete, useDoubleConfirmDelete } from "@/components/DoubleConfirmDelete";
import { usePermissao } from "@/hooks/usePermissao";
import { useOrdensServico } from "@/contexts/OrdensServicoContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { gerarPdfMedicaoControle } from "@/lib/gerarPdfMedicaoControle";
import { gerarContaReceberDeFaturamento } from "@/lib/financeiroFromPC";
import { numeroNotaXml, chaveNotaXml } from "@/lib/numeroNotaXml";

const emptyFaturamento: Omit<Faturamento, "id"> = {
  periodoInicio: "",
  periodoFim: "",
  dataEmissaoNf: "",
  xmlNfNome: "",
  xmlNfConteudo: "",
  numeroNf: "",
  processoNf: "",
  chaveNf: "",
  numeroMedicao: "",
  descricao: "",
  valorBruto: "",
  valorLiquido: "",
  valorFolha: "",
  valeTransporte: "",
  valeAlimentacao: "",
  custoFixo: "",
  foraFolha: "",
  provisaoFerias: "",
  provisao13: "",
  valorVariavel: "",
  anexoNfUrl: "",
  anexoNfNome: "",
  pago: false,
  dataPagamento: "",
};

interface Props {
  faturamentos: Faturamento[];
  onChange: (faturamentos: Faturamento[]) => void | Promise<boolean | void>;
  contratoNumero: string;
  cliente?: Cliente;
  contrato?: Contrato;
}

export default function FaturamentoSection({ faturamentos, onChange, contratoNumero, cliente, contrato }: Props) {
  const navigate = useNavigate();
  const [form, setForm] = useState<Omit<Faturamento, "id">>(emptyFaturamento);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [dataCredito, setDataCredito] = useState("");
  const [senhaPagamento, setSenhaPagamento] = useState("");
  const [comprovantes, setComprovantes] = useState<File[]>([]);
  const [salvando, setSalvando] = useState(false);
  const registrarPagamento = useServerFn(registrarPagamentoFaturamento);
  const queryClient = useQueryClient();
  const { deleteId, requestDelete, cancelDelete } = useDoubleConfirmDelete();
  const { tem } = usePermissao();
  const podeVerValorFolha = tem("clientes.ver_valor_folha");
  const { ordens } = useOrdensServico();
  const { empresa } = useEmpresa();

  const handleGerarRelatorio = async (f: Faturamento) => {
    if (!cliente || !contrato) { toast.error("Dados do contrato indisponíveis."); return; }
    const doc = await gerarPdfMedicaoControle({
      cliente, contrato, faturamento: f, ordens,
      empresaNome: empresa?.razaoSocial || empresa?.nomeFantasia || "",
    });
    doc.save(`Medicao_${contrato.numero}_${f.numeroMedicao || f.id.slice(0, 6)}.pdf`);
  };

  const update = <K extends keyof Omit<Faturamento, "id">>(field: K, value: Omit<Faturamento, "id">[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  // ── Valores monetários em formato BR ────────────────────────────────────────
  // Aceita apenas dígitos, ponto e vírgula durante a digitação; normaliza no blur.
  const parseMoney = (v: string): number | null => {
    if (v === undefined || v === null) return null;
    const s = String(v).trim();
    if (!s) return null;
    // BR: "1.234,56" | US: "1234.56" | "1234" | "1234,5"
    const normalized = s.includes(",")
      ? s.replace(/\./g, "").replace(",", ".")
      : s;
    const num = Number(normalized);
    return isFinite(num) ? num : null;
  };
  const formatMoneyBR = (num: number) =>
    num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const handleMoneyChange = (field: keyof Omit<Faturamento, "id">) => (e: React.ChangeEvent<HTMLInputElement>) => {
    // Mantém somente dígitos, vírgula e ponto durante a digitação (permite editar livremente)
    const cleaned = e.target.value.replace(/[^\d.,-]/g, "");
    update(field, cleaned as never);
  };
  const handleMoneyBlur = (field: keyof Omit<Faturamento, "id">) => (e: React.FocusEvent<HTMLInputElement>) => {
    const num = parseMoney(e.target.value);
    if (num === null) { update(field, "" as never); return; }
    update(field, formatMoneyBR(num) as never);
  };

  const handleImportXml = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".xml")) {
      toast.error("Selecione um arquivo XML válido.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      // Try to extract NF number and value from XML
      try {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(content, "text/xml");
        const getTag = (...names: string[]) => {
          const all = xmlDoc.getElementsByTagName("*");
          for (const n of names) {
            const nLower = n.toLowerCase();
            for (let i = 0; i < all.length; i++) {
              const el = all[i];
              const local = (el.localName || el.nodeName || "").toLowerCase();
              if (local === nLower) {
                const txt = el.textContent?.trim();
                if (txt) return txt;
              }
            }
          }
          return "";
        };
        const nNF = numeroNotaXml(xmlDoc);
        // Valor Bruto = Valor dos Serviços (ValorServicos) na NFS-e
        const vServ = getTag("ValorServicos", "valor_servicos", "vServ", "ValorServico", "valor_servico");
        const vNF = vServ || getTag("vNF", "ValorTotal", "valor_total", "ValorBruto", "valor_bruto");
        const vLiq = getTag("vLiq", "ValorLiquidoNfse", "valor_liquido_nfse", "ValorLiquido", "valor_liquido") || vNF;
        const dhEmi = getTag("dhEmi", "DataEmissao", "data_emissao", "DataEmissaoRps");
        const dataEmi = dhEmi ? dhEmi.substring(0, 10) : "";

        // Converte valores do formato XML (1234.56) para BR (1234,56)
        const toBR = (v: string) => {
          if (!v) return "";
          const num = Number(String(v).replace(",", "."));
          if (!isFinite(num)) return "";
          return num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        };
        const vNFbr = toBR(vNF);
        const vLiqBr = toBR(vLiq);

        const chave = chaveNotaXml(xmlDoc);

        setForm((prev) => ({
          ...prev,
          xmlNfNome: file.name,
          xmlNfConteudo: content.substring(0, 5000),
          numeroNf: nNF,
          chaveNf: chave,
          
          ...(vNFbr && (!prev.valorBruto || prev.valorBruto === "0,00") ? { valorBruto: vNFbr } : {}),
          ...(vLiqBr && (!prev.valorLiquido || prev.valorLiquido === "0,00") ? { valorLiquido: vLiqBr } : {}),
          ...(dataEmi && !prev.dataEmissaoNf ? { dataEmissaoNf: dataEmi } : {}),
        }));


        if (nNF) toast.success("XML importado! Dados extraídos automaticamente.");
        else toast.warning("XML importado, mas o número da Nota Fiscal não foi encontrado. Informe-o manualmente; DPS e RPS não são números da nota.");
      } catch {
        setForm((prev) => ({ ...prev, xmlNfNome: file.name, xmlNfConteudo: content.substring(0, 5000) }));
        toast.success("XML importado.");
      }

    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const anexosDe = (f: { anexosNf?: { nome: string; url: string }[]; anexoNfUrl?: string; anexoNfNome?: string }) =>
    f.anexosNf?.length ? f.anexosNf : (f.anexoNfUrl ? [{ nome: f.anexoNfNome || "NF", url: f.anexoNfUrl }] : []);
  const definirAnexos = (lista: { nome: string; url: string }[]) =>
    setForm((prev) => ({ ...prev, anexosNf: lista, anexoNfUrl: lista[0]?.url || "", anexoNfNome: lista[0]?.nome || "" }));

  const handleAnexoNf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const atuais = anexosDe(form);
    const vagas = 5 - atuais.length;
    if (vagas <= 0) { toast.error("Limite de 5 arquivos atingido."); return; }
    if (files.length > vagas) toast.error(`Só é possível anexar até 5 arquivos. ${files.length - vagas} arquivo(s) ignorado(s).`);
    const novos = await Promise.all(files.slice(0, vagas).map(async (file) => ({ nome: file.name, url: await lerArquivoBase64(file) })));
    definirAnexos([...atuais, ...novos]);
    toast.success(novos.length > 1 ? `${novos.length} arquivos anexados.` : "Arquivo anexado.");
  };

  const handleSave = async (pagamento?: { data: string; senha: string }) => {
    if (salvando) return;
    if (!form.periodoInicio || !form.periodoFim) {
      toast.error("Informe o período do faturamento.");
      return;
    }
    // Normaliza todos os campos monetários para formato BR e valida
    const moneyFields: (keyof Omit<Faturamento, "id">)[] = [
      "valorBruto", "valorLiquido", "valorFolha", "valorVariavel",
      "valeAlimentacao", "valeTransporte", "custoFixo", "foraFolha",
      "provisaoFerias", "provisao13",
    ];
    const normalizedForm = { ...form };
    if (pagamento) {
      if (!dataCreditoSchema.safeParse(pagamento.data).success || !pagamento.senha) {
        toast.error("Informe a data do crédito em conta e sua senha.");
        return;
      }
      normalizedForm.pago = true;
      normalizedForm.dataPagamento = pagamento.data;
    }
    for (const field of moneyFields) {
      const raw = (form as any)[field];
      if (raw === "" || raw === undefined || raw === null) continue;
      const num = parseMoney(String(raw));
      if (num === null) {
        toast.error(`Valor inválido no campo monetário.`);
        return;
      }
      (normalizedForm as any)[field] = formatMoneyBR(num);
    }

    let savedId = editingId;
    let nextFaturamentos: Faturamento[];
    if (editingId) {
      nextFaturamentos = faturamentos.map((f) => (f.id === editingId ? { ...f, ...normalizedForm } : f));
    } else {
      const novo: Faturamento = { id: crypto.randomUUID(), ...normalizedForm };
      savedId = novo.id;
      nextFaturamentos = [...faturamentos, novo];
    }

    setSalvando(true);
    try {
    let ok: boolean | void;
    if (pagamento) {
      if (!cliente || !contrato || !savedId) throw new Error("Dados do contrato indisponíveis.");
      await registrarPagamento({ data: { clienteId: cliente.id, contratoId: contrato.id, senha: pagamento.senha, novosComprovantes: await Promise.all(comprovantes.map(lerComprovante)), faturamento: { id: savedId, ...normalizedForm, pago: true } } });
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
      ok = true;
    } else {
      ok = await onChange(nextFaturamentos);
    }
    if (ok === false) {
      toast.error("Não foi possível gravar o faturamento.");
      return;
    }
    toast.success(editingId ? "Faturamento atualizado!" : "Faturamento adicionado!");

    // gera/atualiza Conta a Receber se houver NF e valor
    if (savedId && (normalizedForm.numeroNf || normalizedForm.numeroMedicao) && (normalizedForm.valorLiquido || normalizedForm.valorBruto)) {
      gerarContaReceberDeFaturamento(
        { id: savedId, ...normalizedForm },
        { clienteId: cliente?.id, clienteNome: cliente?.nome || cliente?.nomeFantasia, contratoId: contrato?.id, contratoNumero: contratoNumero }
      );
    }
    setForm(emptyFaturamento);
    setEditingId(null);
    setPagamentoOpen(false);
    setSenhaPagamento(""); setComprovantes([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível registrar o faturamento.");
    } finally {
      setSalvando(false);
    }
  };

  const handleEdit = (f: Faturamento) => {
    setEditingId(f.id);
    const { id, ...rest } = f;
    setForm(rest);
  };

  const handleDelete = async (id: string) => {
    const ok = await onChange(faturamentos.filter((f) => f.id !== id));
    if (ok === false) {
      toast.error("Não foi possível remover o faturamento.");
      return;
    }
    toast.success("Faturamento removido.");
    if (editingId === id) {
      setForm(emptyFaturamento);
      setEditingId(null);
    }
  };

  const formatCurrency = (val?: string | null) => {
    if (val === undefined || val === null || val === "") return "—";
    // Aceita formato BR ("1.234,56") ou US ("1234.56")
    const s = String(val).trim();
    const normalized = s.includes(",")
      ? s.replace(/\./g, "").replace(",", ".")
      : s;
    const num = parseFloat(normalized);
    if (isNaN(num)) return s;
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  return (
    <div className="mt-4 border border-border rounded-lg p-4 bg-muted/30">
      <h3 className="text-sm font-semibold text-foreground mb-4">
        Faturamento — Contrato {contratoNumero}
      </h3>

      {/* Form */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mb-4">
        <div>
          <label className="field-label">Período Início *</label>
          <Input type="date" value={form.periodoInicio} onChange={(e) => update("periodoInicio", e.target.value)} />
        </div>
        <div>
          <label className="field-label">Período Fim *</label>
          <Input type="date" value={form.periodoFim} onChange={(e) => update("periodoFim", e.target.value)} />
        </div>
        <div>
          <label className="field-label">Data Emissão NF</label>
          <div className="flex gap-2">
            <Input type="date" value={form.dataEmissaoNf} onChange={(e) => update("dataEmissaoNf", e.target.value)} className="flex-1" />
            <label className="cursor-pointer">
              <input type="file" accept=".xml" className="hidden" onChange={handleImportXml} />
              <Button type="button" variant="outline" size="icon" asChild title="Importar XML da NF">
                <span><Upload className="h-4 w-4" /></span>
              </Button>
            </label>
          </div>
          {form.xmlNfNome && (
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <FileText className="h-3 w-3" /> {form.xmlNfNome}
              <button type="button" onClick={() => setForm(p => ({ ...p, xmlNfNome: "", xmlNfConteudo: "" }))} className="text-destructive hover:text-destructive/80">
                <X className="h-3 w-3" />
              </button>
            </p>
          )}
        </div>
        <div>
          <label className="field-label">Nº Medição</label>
          <Input placeholder="Nº da medição" value={form.numeroMedicao} onChange={(e) => update("numeroMedicao", e.target.value)} />
        </div>
        <div>
          <label className="field-label">Nº Nota Fiscal</label>
          <Input placeholder="Nº da NF" value={form.numeroNf} onChange={(e) => update("numeroNf", e.target.value)} />
        </div>
        <div>
          <label className="field-label">Processo da NF</label>
          <Input placeholder="Nº do processo" value={form.processoNf || ""} onChange={(e) => update("processoNf", e.target.value)} />
        </div>
        <div className="sm:col-span-2 md:col-span-3">
          <label className="field-label">Chave da Nota Fiscal</label>
          <Input placeholder="Chave de acesso (44 ou 50 dígitos)" maxLength={50} value={form.chaveNf} onChange={(e) => update("chaveNf", e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="sm:col-span-2">
          <label className="field-label">Descrição</label>
          <Input placeholder="Descrição do faturamento" value={form.descricao} onChange={(e) => update("descricao", e.target.value)} />
        </div>
        <div>
          <label className="field-label">Valor Bruto</label>
          <Input inputMode="decimal" placeholder="0,00" value={form.valorBruto} onChange={handleMoneyChange("valorBruto")} onBlur={handleMoneyBlur("valorBruto")} />
        </div>
        <div>
          <label className="field-label">Valor Líquido</label>
          <Input inputMode="decimal" placeholder="0,00" value={form.valorLiquido} onChange={handleMoneyChange("valorLiquido")} onBlur={handleMoneyBlur("valorLiquido")} />
        </div>
        {podeVerValorFolha && (
          <div>
            <label className="field-label flex items-center gap-1">
              <Lock className="h-3 w-3 text-primary" /> Valor Folha
            </label>
            <Input inputMode="decimal" placeholder="0,00" value={form.valorFolha} onChange={handleMoneyChange("valorFolha")} onBlur={handleMoneyBlur("valorFolha")} />
          </div>
        )}
        {podeVerValorFolha && (
          <div>
            <label className="field-label">Valor da Variável</label>
            <Input inputMode="decimal" placeholder="0,00" value={form.valorVariavel || ""} onChange={handleMoneyChange("valorVariavel")} onBlur={handleMoneyBlur("valorVariavel")} />
          </div>
        )}
        {podeVerValorFolha && (
          <>
            <div>
              <label className="field-label">Vale Alimentação</label>
              <Input inputMode="decimal" placeholder="0,00" value={form.valeAlimentacao} onChange={handleMoneyChange("valeAlimentacao")} onBlur={handleMoneyBlur("valeAlimentacao")} />
            </div>
            <div>
              <label className="field-label">Custo Fixo</label>
              <Input inputMode="decimal" placeholder="0,00" value={form.custoFixo} onChange={handleMoneyChange("custoFixo")} onBlur={handleMoneyBlur("custoFixo")} />
            </div>
            <div>
              <label className="field-label">Fora Folha</label>
              <Input inputMode="decimal" placeholder="0,00" value={form.foraFolha} onChange={handleMoneyChange("foraFolha")} onBlur={handleMoneyBlur("foraFolha")} />
            </div>
            <div>
              <label className="field-label">Provisão de Férias</label>
              <Input inputMode="decimal" placeholder="0,00" value={form.provisaoFerias} onChange={handleMoneyChange("provisaoFerias")} onBlur={handleMoneyBlur("provisaoFerias")} />
            </div>
            <div>
              <label className="field-label">Provisão de 13º Salário</label>
              <Input inputMode="decimal" placeholder="0,00" value={form.provisao13} onChange={handleMoneyChange("provisao13")} onBlur={handleMoneyBlur("provisao13")} />
            </div>
            <div>
              <label className="field-label">Vale Transporte</label>
              <Input inputMode="decimal" placeholder="0,00" value={form.valeTransporte} onChange={handleMoneyChange("valeTransporte")} onBlur={handleMoneyBlur("valeTransporte")} />
            </div>
          </>
        )}
        <div>
          <label className="field-label">Anexar NF ({anexosDe(form).length}/5)</label>
          <label className={anexosDe(form).length >= 5 ? "pointer-events-none opacity-50" : "cursor-pointer"}>
            <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleAnexoNf} />
            <Button type="button" variant="outline" size="sm" asChild className="w-full gap-2">
              <span><Upload className="h-3.5 w-3.5" /> {anexosDe(form).length >= 5 ? "Limite de 5 arquivos" : "Selecionar arquivos"}</span>
            </Button>
          </label>
          {anexosDe(form).length > 0 && (
            <ul className="mt-2 space-y-1">
              {anexosDe(form).map((a, i) => (
                <li key={i} className="flex items-start gap-1 text-xs text-muted-foreground">
                  <FileText className="mt-0.5 h-3 w-3 shrink-0" /> <span className="min-w-0 break-words">{a.nome}</span>
                  <button type="button" title="Remover anexo" onClick={() => definirAnexos(anexosDe(form).filter((_, j) => j !== i))} className="text-destructive hover:text-destructive/80 ml-1">
                    <X className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-end gap-4">
          <Button type="button" variant={form.pago ? "default" : "outline"} disabled={salvando || !tem("clientes.editar")} onClick={() => { setDataCredito(form.dataPagamento || ""); setSenhaPagamento(""); setComprovantes([]); setPagamentoOpen(true); }}>
            <Receipt className="h-4 w-4 mr-2" /> Pago
          </Button>
          {form.pago && (
            <div className="flex-1">
              <label className="field-label">Data do crédito em conta</label>
              <Input type="date" value={form.dataPagamento} readOnly />
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <Button size="sm" type="button" disabled={salvando} onClick={() => handleSave()}>
          <Plus className="h-3.5 w-3.5 mr-1" />
          {editingId ? "Salvar Alterações" : "Adicionar Faturamento"}
        </Button>
        {editingId && (
          <Button size="sm" variant="outline" type="button" onClick={() => { setForm(emptyFaturamento); setEditingId(null); }}>
            Cancelar
          </Button>
        )}
      </div>

      {/* List */}
      {faturamentos.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">Nenhum faturamento cadastrado.</p>
      ) : (
        <div className="divide-y divide-border">
          {faturamentos.map((f) => (
            <div key={f.id} className="py-3 flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-sm">
                <p className="font-medium text-foreground">
                  Medição {f.numeroMedicao || "—"}
                </p>
                <p className="text-muted-foreground truncate sm:col-span-2">{f.descricao || "—"}</p>
                <p className="text-muted-foreground tabular-nums">
                  {f.periodoInicio ? new Date(f.periodoInicio + "T00:00:00").toLocaleDateString("pt-BR") : "—"} a{" "}
                  {f.periodoFim ? new Date(f.periodoFim + "T00:00:00").toLocaleDateString("pt-BR") : "—"}
                </p>
                <p className="text-muted-foreground">
                  NF: {f.numeroNf || "—"} {f.processoNf ? `| Processo: ${f.processoNf}` : ""}
                </p>
                <p className="text-muted-foreground">Bruto: {formatCurrency(f.valorBruto)}</p>
                <p className="text-muted-foreground">Líquido: {formatCurrency(f.valorLiquido)}</p>
                <p className="text-muted-foreground">Variável: {formatCurrency(f.valorVariavel)}</p>
                {podeVerValorFolha && (
                  <p className="text-primary font-medium flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Folha: {formatCurrency(f.valorFolha)}
                  </p>
                )}
                {podeVerValorFolha && (
                  <>
                    <p className="text-muted-foreground">VT: {formatCurrency(f.valeTransporte)}</p>
                    <p className="text-muted-foreground">Vale Alim.: {formatCurrency(f.valeAlimentacao)}</p>
                    <p className="text-muted-foreground">Custo Fixo: {formatCurrency(f.custoFixo)}</p>
                    <p className="text-muted-foreground">Fora Folha: {formatCurrency(f.foraFolha)}</p>
                    <p className="text-muted-foreground">Prov. Férias: {formatCurrency(f.provisaoFerias)}</p>
                    <p className="text-muted-foreground">Prov. 13º: {formatCurrency(f.provisao13)}</p>
                  </>
                )}
                <p className="text-muted-foreground">
                  Emissão: {f.dataEmissaoNf ? new Date(f.dataEmissaoNf + "T00:00:00").toLocaleDateString("pt-BR") : "—"}
                </p>
                <p className={`font-medium ${f.pago ? "text-emerald-600" : "text-amber-600"}`}>
                  {f.pago ? `Crédito em conta: ${f.dataPagamento ? new Date(f.dataPagamento + "T00:00:00").toLocaleDateString("pt-BR") : "—"}` : "Pendente"}
                </p>
                {cliente && contrato && <div className="sm:col-span-full"><ListaComprovantesPagamento anexos={f.comprovantesPagamento} clienteId={cliente.id} contratoId={contrato.id} faturamentoId={f.id} /></div>}
                {anexosDe(f).length > 0 && (
                  <div className="sm:col-span-full flex min-w-0 flex-col gap-0.5">
                    {anexosDe(f).map((a, i) => (
                      <a key={i} href={a.url} download={a.nome} className="flex min-w-0 items-start gap-1 text-muted-foreground hover:text-primary">
                        <FileText className="mt-0.5 h-3 w-3 shrink-0" /> <span className="min-w-0 break-words">{a.nome}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="sm" type="button" onClick={() => handleGerarRelatorio(f)} className="text-xs gap-1" title="Relatório de Medição (PDF)">
                  <FileDown className="h-3.5 w-3.5" /> Relatório
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="text-xs gap-1"
                  title="Emitir NFS-e (homologação)"
                  onClick={() => {
                    const params = new URLSearchParams({
                      faturamentoId: f.id,
                      clienteId: cliente?.id || "",
                      contrato: contratoNumero || "",
                      valor: String(f.valorBruto || ""),
                      descricao: f.descricao || `Medição ${f.numeroMedicao || ""}`.trim(),
                    });
                    navigate(`/financeiro/nfse?emitir=1&${params.toString()}`);
                  }}
                >
                  <Receipt className="h-3.5 w-3.5" /> NFS-e
                </Button>
                <Button variant="ghost" size="sm" type="button" onClick={() => handleEdit(f)} className="text-xs">Editar</Button>
                <Button variant="ghost" size="sm" type="button" onClick={() => requestDelete(f.id)} className="text-destructive hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Dialog open={pagamentoOpen} onOpenChange={open => { if (salvando) return; setPagamentoOpen(open); if (!open) { setSenhaPagamento(""); setComprovantes([]); } }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Registrar pagamento</DialogTitle>
            <DialogDescription>Faturamento — Contrato {contratoNumero}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="data-credito-faturamento" className="field-label">Data do crédito em conta *</label>
              <Input id="data-credito-faturamento" type="date" value={dataCredito} onChange={e => setDataCredito(e.target.value)} disabled={salvando} />
            </div>
            <div>
              <label htmlFor="senha-pagamento-faturamento" className="field-label">Confirme sua senha *</label>
              <Input id="senha-pagamento-faturamento" type="password" autoComplete="current-password" maxLength={200} value={senhaPagamento} onChange={e => setSenhaPagamento(e.target.value)} disabled={salvando} />
            </div>
            <CampoComprovantesPagamento arquivos={comprovantes} onChange={setComprovantes} existentes={form.comprovantesPagamento?.length ?? 0} disabled={salvando} />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={salvando} onClick={() => { setPagamentoOpen(false); setSenhaPagamento(""); setComprovantes([]); }}>Cancelar</Button>
            <Button disabled={salvando || !dataCredito || !senhaPagamento} onClick={() => handleSave({ data: dataCredito, senha: senhaPagamento })}>{salvando ? "Registrando..." : "Confirmar pagamento"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DoubleConfirmDelete open={!!deleteId} onOpenChange={(open) => !open && cancelDelete()} onConfirm={() => { if (deleteId) { handleDelete(deleteId); cancelDelete(); } }} />
    </div>
  );
}
