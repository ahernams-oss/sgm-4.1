import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { duplicarPlanoPmocSchema, type DuplicarPlanoPmocInput } from "./duplicarPlanoPmoc";

export async function executarDuplicacaoPlanoPmoc(supabase: SupabaseClient<Database>, input: DuplicarPlanoPmocInput) {
  const data = duplicarPlanoPmocSchema.parse(input);
  const { data: permitido, error: erroPermissao } = await supabase.rpc("has_module", { _modulo: "pmoc.criar" });
  if (erroPermissao || !permitido) throw new Error("Você não possui permissão para duplicar planos PMOC.");
  const { data: resultado, error } = await supabase.rpc("pmoc_duplicar_plano", {
    _plano_id: data.planoId, _titulo: data.titulo,
  });
  if (error || !resultado) throw new Error(error?.message || "Não foi possível duplicar o plano.");
  return resultado;
}