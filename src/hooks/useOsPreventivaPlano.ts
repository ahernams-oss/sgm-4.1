// Gera, imprime e conclui as Ordens de Serviço Preventivas das atividades do Plano de Manutenção.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { insertRow, updateRow } from "@/lib/supabaseHelper";
import { useAuth } from "@/contexts/AuthContext";
import { useEmpresa } from "@/contexts/EmpresaContext";
import { useClientes } from "@/contexts/ClientesContext";
import { usePlanosManutencao, type PlanoAtividade, type PlanoManutencao } from "@/contexts/PlanosManutencaoContext";
import { rowToOrdem } from "@/contexts/OrdensServicoContext";
import type { OsAssinatura } from "@/contexts/OsAssinaturasContext";
import type { ItemExecutado } from "@/lib/itensPlanoManutencao";
import { conclusaoOsPreventiva, ordemPreventivaDaAtividade, separarPorOs } from "@/lib/osPreventivaPlano";

const db = supabase as any;

export function useOsPreventivaPlano() {
  const { usuarioLogado } = useAuth();
  const { empresa } = useEmpresa();
  const { clientes } = useClientes();
  const { refresh } = usePlanosManutencao();
  const qc = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const usuario = usuarioLogado as any;
  const atualizarOrdens = () => qc.invalidateQueries({ queryKey: ["ordens_servico"] });

  const criar = async (plano: PlanoManutencao, atividade: PlanoAtividade, bdi: number) => {
    const row = await insertRow("ordens_servico", ordemPreventivaDaAtividade({ plano, atividade, bdi, usuario, agora: new Date() }));
    return row ? { os_id: String(row.id), os_numero: Number(row.numero) || 0 } : null;
  };

  /** Gera uma O.S. Preventiva para cada atividade que ainda não tem uma em aberto. */
  const gerar = async (plano: PlanoManutencao, atividades: PlanoAtividade[], bdi: number) => {
    const { semOs } = separarPorOs(atividades);
    if (semOs.length === 0) return void toast.info("As atividades escolhidas já têm Ordem de Serviço em aberto.");
    setOcupado(true);
    const numeros: number[] = [];
    try {
      for (const a of semOs) {
        const os = await criar(plano, a, bdi);
        if (!os) break;
        const ok = await updateRow("plano_manutencao_atividades", a.id, os);
        if (!ok) { toast.error(`A OS ${os.os_numero} foi criada, mas não ficou ligada à atividade "${a.descricao}". Confira em Ordens de Serviço.`); break; }
        numeros.push(os.os_numero);
      }
    } finally {
      await refresh(); void atualizarOrdens(); setOcupado(false);
    }
    if (numeros.length > 0) toast.success(numeros.length === 1 ? `Ordem de Serviço Preventiva ${numeros[0]} gerada.` : `${numeros.length} Ordens de Serviço Preventivas geradas (${numeros.join(", ")}).`);
  };

  /** Imprime a O.S. das atividades: uma só sai no PDF individual; várias, em um único PDF em lote. */
  const imprimir = async (atividades: PlanoAtividade[]) => {
    const { comOs } = separarPorOs(atividades);
    if (comOs.length === 0) return void toast.info("Gere a Ordem de Serviço antes de imprimir.");
    setOcupado(true);
    try {
      const ids = comOs.map(a => a.os_id as string);
      const [{ data: linhas, error }, { data: assinaturas }] = await Promise.all([
        db.from("ordens_servico").select("*").in("id", ids),
        db.from("os_assinaturas").select("*").in("os_id", ids),
      ]);
      if (error) return void toast.error("Não foi possível carregar as Ordens de Serviço.");
      const porId = new Map<string, any>((linhas ?? []).map((r: any) => [String(r.id), r]));
      const sumidas = comOs.filter(a => !porId.has(a.os_id as string));
      for (const a of sumidas) await updateRow("plano_manutencao_atividades", a.id, { os_id: "", os_numero: 0 });
      if (sumidas.length > 0) { await refresh(); toast.warning(`${sumidas.length} O.S. não existe(m) mais e foi(ram) desvinculada(s); gere novamente.`); }
      const lista = ids.flatMap(id => {
        const r = porId.get(id);
        if (!r) return [];
        const os = rowToOrdem(r);
        return [{ os, empresa, cliente: clientes.find(c => c.id === os.clienteId), assinaturas: ((assinaturas ?? []) as OsAssinatura[]).filter(s => s.os_id === id) }];
      });
      if (lista.length === 0) return;
      const pdf = await import("@/lib/gerarPdfOrdemServico");
      const unica = lista[0];
      if (lista.length === 1 && unica) await pdf.gerarPdfOrdemServico(unica);
      else await pdf.gerarPdfOrdemServicoLote(lista);
      const naoImpressas = lista.filter(l => !l.os.impresso).map(l => l.os.id);
      if (naoImpressas.length > 0) {
        await db.from("ordens_servico").update({ impresso: true, impresso_em: new Date().toISOString(), impresso_por: usuario?.nome || "Sistema" }).in("id", naoImpressas);
        void atualizarOrdens();
      }
    } catch {
      toast.error("Não foi possível gerar o PDF da Ordem de Serviço.");
    } finally { setOcupado(false); }
  };

  /**
   * Chamado ao registrar a execução: leva as quantidades executadas para a O.S. da atividade e a marca como Executada.
   * Devolve a O.S. a gravar na execução; sem O.S. (ou O.S. cancelada/excluída), devolve vazio.
   */
  const concluirNaExecucao = async (p: {
    plano: PlanoManutencao; atividade: PlanoAtividade; bdi: number; itens: ItemExecutado[];
    data: string; descricao: string; fotos?: Array<{ id: string; url: string }>; gerarSeFaltar?: boolean;
  }): Promise<{ os_id: string; os_numero: number }> => {
    const vazio = { os_id: "", os_numero: 0 };
    try {
      let osId = (p.atividade.os_id ?? "").trim();
      if (!osId && p.gerarSeFaltar) osId = (await criar(p.plano, p.atividade, p.bdi))?.os_id ?? "";
      if (!osId) return vazio;
      const { data: os } = await db.from("ordens_servico").select("id, numero, situacao, historico, fotos").eq("id", osId).maybeSingle();
      if (!os || os.situacao === "Cancelada") return vazio;
      const patch = conclusaoOsPreventiva(os, { itens: p.itens, data: p.data, descricao: p.descricao, usuario: usuario?.nome, agora: new Date(), ...(p.fotos ? { fotos: p.fotos } : {}) });
      if (patch && !(await updateRow("ordens_servico", osId, patch))) toast.warning(`Execução registrada, mas a OS ${os.numero} não foi atualizada. Ajuste-a em Ordens de Serviço.`);
      void atualizarOrdens();
      return { os_id: osId, os_numero: Number(os.numero) || 0 };
    } catch {
      toast.warning("Execução registrada, mas a Ordem de Serviço não foi atualizada.");
      return vazio;
    }
  };

  return { gerar, imprimir, concluirNaExecucao, ocupado };
}
