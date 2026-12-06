import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { conferirEventuais, lerPlanilhaEventuais, type ConferenciaEventual } from "@/lib/servicosEventuaisPlanilha";
import { baixarModeloEventuais, carregarModeloEventuais } from "@/lib/modeloEventuaisDownload";

type Props = { clienteId: string; contratoId: string; nomeCliente: string; numeroContrato: string; existentes: string[]; podeImportar: boolean; carregando: boolean };
export default function ServicosEventuaisPlanilha({ clienteId, contratoId, nomeCliente, numeroContrato, existentes, podeImportar, carregando }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [conferencia, setConferencia] = useState<ConferenciaEventual[]>([]);
  const [resultado, setResultado] = useState<string | null>(null);
  const [modelo, setModelo] = useState<Blob | null>(null);
  const [preparandoModelo, setPreparandoModelo] = useState(true);
  const [tentativaModelo, setTentativaModelo] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setPreparandoModelo(true);
    void carregarModeloEventuais(controller.signal)
      .then(blob => { if (!controller.signal.aborted) setModelo(blob); })
      .catch(e => { if (!controller.signal.aborted) toast.error(e instanceof Error ? e.message : "Não foi possível carregar a planilha modelo."); })
      .finally(() => { if (!controller.signal.aborted) setPreparandoModelo(false); });
    return () => controller.abort();
  }, [tentativaModelo]);
  const novos = conferencia.filter(c => c.situacao === "Novo");
  const erros = conferencia.filter(c => c.situacao === "Erro").length;
  async function ler(file?: File) {
    if (!file || !podeImportar || carregando || ocupado) return;
    setOcupado(true);
    try {
      const dados = await lerPlanilhaEventuais(file);
      setConferencia(conferirEventuais(dados, clienteId, contratoId, existentes));
      setResultado(null); setAberto(true);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível ler a planilha."); }
    finally { setOcupado(false); if (input.current) input.current.value = ""; }
  }
  async function importar() {
    if (!podeImportar || ocupado || resultado || erros || !novos.length) return;
    setOcupado(true);
    try {
      const entradas = novos.flatMap(c => c.entrada ? [c.entrada] : []);
      const { data, error } = await supabase.from("servicos_eventuais").upsert(entradas, { onConflict: "cliente_id,contrato_id,item", ignoreDuplicates: true }).select("id");
      if (error) throw error;
      const mensagem = `${data.length} item(ns) importado(s); ${conferencia.length - data.length} ignorado(s). Cadastros existentes preservados.`;
      setResultado(mensagem); toast.success(mensagem);
      await Promise.all([qc.invalidateQueries({ queryKey: ["servicos-eventuais", clienteId, contratoId] }), qc.invalidateQueries({ queryKey: ["servicos-eventuais-os", clienteId, contratoId] })]);
    } catch (e) { toast.error(e && typeof e === "object" && "code" in e && e.code === "42501" ? "Sem permissão para importar neste cliente e contrato." : "Não foi possível confirmar a importação. Atualize a lista antes de tentar novamente."); }
    finally { setOcupado(false); }
  }
  return <>
    <Button variant="outline" disabled={preparandoModelo} onClick={() => { if (modelo) baixarModeloEventuais(modelo); else setTentativaModelo(v => v + 1); }}><FileSpreadsheet className="mr-2 h-4 w-4" />{preparandoModelo ? "Preparando modelo…" : "Planilha modelo"}</Button>
    {podeImportar && <><Button variant="outline" disabled={ocupado || carregando} onClick={() => input.current?.click()}><Upload className="mr-2 h-4 w-4" />{ocupado ? "Processando…" : "Importar planilha"}</Button><input type="file" ref={input} className="hidden" accept=".xlsx" aria-label="Planilha de serviços eventuais" onChange={e => void ler(e.target.files?.[0])} /></>}
    <Dialog open={aberto} onOpenChange={v => { if (!ocupado) setAberto(v); }}><DialogContent className="sm:max-w-4xl"><DialogHeader><DialogTitle>{resultado ? "Resultado da importação" : "Conferir serviços eventuais"}</DialogTitle><DialogDescription>{nomeCliente} · Contrato {numeroContrato}. Itens existentes neste contrato não serão alterados.</DialogDescription></DialogHeader>
      {resultado ? <p role="status">{resultado}</p> : <p className="text-sm">{novos.length} novos · {conferencia.filter(c => c.situacao === "Ignorado").length} ignorados · {erros} com erro</p>}
      {erros > 0 && <p role="alert" className="text-sm text-destructive">Corrija as linhas com erro na planilha e selecione o arquivo novamente.</p>}
      {!resultado && <div className="max-h-80 overflow-auto"><Table><TableHeader><TableRow><TableHead>Linha</TableHead><TableHead>Item / Discriminação</TableHead><TableHead>Situação</TableHead><TableHead>Observação</TableHead></TableRow></TableHeader><TableBody>{conferencia.map(c => <TableRow key={c.linha}><TableCell>{c.linha}</TableCell><TableCell className="max-w-sm whitespace-normal break-words">{c.item} — {c.descricao}</TableCell><TableCell>{c.situacao}</TableCell><TableCell className="max-w-xs whitespace-normal break-words">{c.motivo}</TableCell></TableRow>)}</TableBody></Table></div>}
      <DialogFooter><Button variant="outline" disabled={ocupado} onClick={() => setAberto(false)}>{resultado ? "Fechar" : "Cancelar"}</Button>{!resultado && <Button disabled={ocupado || erros > 0 || !novos.length} onClick={() => void importar()}>{ocupado ? "Importando…" : `Importar ${novos.length} item(ns)`}</Button>}</DialogFooter>
    </DialogContent></Dialog>
  </>;
}