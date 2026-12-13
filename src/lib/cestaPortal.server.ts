import type { SupabaseClient } from "@supabase/supabase-js";
import { formatarRetiradaKit } from "./cestaNatal";
import type { CartaoPortalCesta } from "./cestaPortal";

/** The employee ID must come from the verified portal credential, never request input. */
export async function listarCartoesPortal(db: SupabaseClient, funcionarioId: string): Promise<CartaoPortalCesta[]> {
  if (!funcionarioId) throw new Error("Funcionário não identificado.");
  const { data: funcionario, error: erroFuncionario } = await db.from("funcionarios")
    .select("nome,cpf,cliente_id").eq("id", funcionarioId).maybeSingle();
  if (erroFuncionario || !funcionario) throw new Error("Funcionário não encontrado.");
  const { data: cartoes, error } = await db.from("cestas_natal")
    .select("id,campanha,codigo,controle,data_retirada,hora_retirada,local_retirada,retirado_em,cestas_natal_portal!inner(enviado_em)")
    .eq("funcionario_id", funcionarioId).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Não foi possível consultar os cartões.");
  let local = "—";
  if (funcionario.cliente_id) {
    const { data: cliente, error: erroCliente } = await db.from("clientes").select("nome").eq("id", funcionario.cliente_id).maybeSingle();
    if (erroCliente) throw new Error("Não foi possível consultar o local de trabalho.");
    local = cliente?.nome ?? "—";
  }
  return (cartoes ?? []).map(cartao => {
    const publicacao = Array.isArray(cartao.cestas_natal_portal) ? cartao.cestas_natal_portal[0] : cartao.cestas_natal_portal;
    return {
      id: cartao.id, campanha: cartao.campanha, codigo: cartao.codigo, controle: cartao.controle,
      nome: funcionario.nome, cpf: funcionario.cpf ?? "", local,
      localRetirada: cartao.local_retirada ?? "—",
      dataRetirada: formatarRetiradaKit(cartao.data_retirada, cartao.hora_retirada),
      enviadoEm: publicacao?.enviado_em ?? "", retiradoEm: cartao.retirado_em,
    };
  });
}