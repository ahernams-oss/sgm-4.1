import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { RegistroPainel } from "./painelSmartSsOs";

export async function lerPainelSmart(db: SupabaseClient<Database>, cliente: string): Promise<RegistroPainel[]> {
  const ler = async (tabela: "ordens_servico" | "solicitacoes_servicos", origem: "OS" | "SS") => {
    const registros: RegistroPainel[] = [];
    // Paginação completa, somente campos do painel, com RLS da sessão e filtro no banco.
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await db.from(tabela)
        .select("id,numero,situacao,descricao_servicos,local_descricao,pavimento_descricao,setor_descricao,prioridade,created_at")
        .eq("cliente_id", cliente).order("id").range(inicio, inicio + 999);
      if (error) throw new Error("Não foi possível carregar as solicitações e ordens. Tente atualizar.");
      registros.push(...(data ?? []).map(r => ({
        id: r.id, origem, numero: r.numero ?? 0, situacao: r.situacao ?? "",
        descricao: r.descricao_servicos ?? "", local: r.local_descricao ?? "",
        pavimento: r.pavimento_descricao ?? "", setor: r.setor_descricao ?? "",
        prioridade: r.prioridade ?? "", data: r.created_at ?? "",
      })));
      if ((data?.length ?? 0) < 1000) return registros;
    }
  };
  const [ss, os] = await Promise.all([ler("solicitacoes_servicos", "SS"), ler("ordens_servico", "OS")]);
  return [...ss, ...os];
}