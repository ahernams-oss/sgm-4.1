// Confere no servidor quem está autorizando um ajuste financeiro: senha, perfil e se é outra pessoa.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { pode, usuarioSgmPorId } from "@/lib/edge/permissao";
import { senhaUsuarioConfere } from "./senhaUsuario.server";
import { PERMISSAO_AUTORIZAR_AJUSTE, motivoRecusaAutorizacao } from "./autorizacaoFinanceira";

export type ResultadoAutorizacao = { ok: true; email: string; nome: string } | { ok: false; erro: string };

const semCuringas = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function conferirSupervisor(solicitanteId: string, emailInformado: string, senha: string): Promise<ResultadoAutorizacao> {
  const email = emailInformado.trim().toLowerCase();
  const { data, error } = await supabaseAdmin.from("usuarios").select("id, email, ativo").ilike("email", semCuringas(email)).limit(5);
  if (error) {
    console.error("[autorizacao-financeira] falha ao localizar o supervisor", error);
    return { ok: false, erro: "Não foi possível conferir a autorização agora. Tente novamente." };
  }
  const candidatos = (data ?? []).filter((u) => String(u.email ?? "").trim().toLowerCase() === email && u.ativo !== false);
  const linha = candidatos.length === 1 ? candidatos[0] : undefined;
  const supervisor = linha ? await usuarioSgmPorId(String(linha.id)) : null;
  const credenciaisValidas = !!supervisor && (await senhaUsuarioConfere(supervisor.id, senha));
  const erro = motivoRecusaAutorizacao({
    credenciaisValidas,
    mesmoUsuario: !!supervisor && supervisor.id === solicitanteId,
    temPermissao: !!supervisor && pode({ tipo: "usuario", usuario: supervisor }, PERMISSAO_AUTORIZAR_AJUSTE),
  });
  if (erro || !supervisor) return { ok: false, erro: erro ?? "Não foi possível conferir a autorização." };
  return { ok: true, email: supervisor.email.trim().toLowerCase(), nome: supervisor.nome };
}
