import { supabase } from "@/integrations/supabase/client";

export const ACESSO_CLIENTES_QK = ["acesso-clientes"] as const;

/** O banco decide o cargo e a seleção; dados locais nunca concedem acesso. */
export const MSG_SEM_SESSAO_CLIENTES = "Sessão expirada. Entre novamente para atualizar os clientes liberados.";

export async function carregarClientesLiberados(): Promise<string[]> {
  // Sem sessão a chamada iria como visitante e o banco a recusaria (42501) a cada atualização.
  const { data: sessao } = await supabase.auth.getSession();
  if (!sessao.session) throw new Error(MSG_SEM_SESSAO_CLIENTES);
  const ids: string[] = [];
  const tamanho = 1000;
  for (let inicio = 0; ; inicio += tamanho) {
    // Função escalar não expõe uma coluna ordenável pelo PostgREST; ordenar localmente.
    const { data, error } = await supabase.rpc("sgm_clientes_acesso_atual")
      .range(inicio, inicio + tamanho - 1);
    if (error) throw error;
    const lote = data ?? [];
    ids.push(...lote);
    if (lote.length < tamanho) return ids.sort((a, b) => a.localeCompare(b));
  }
}