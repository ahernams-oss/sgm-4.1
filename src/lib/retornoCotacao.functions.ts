import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PERMISSAO_RETORNO_APROVACAO, STATUS_DESTINO_RETORNO, STATUS_ORIGEM_RETORNO } from "./retornoCotacao";

const sessaoRetorno = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export type ResultadoRetorno = { ok: true } | { ok: false; erro: string };

export const retornarCotacaoParaAprovacao = createServerFn({ method: "POST" })
  .middleware([sessaoRetorno, requireSupabaseAuth])
  .inputValidator(input => z.object({
    cotacaoId: z.string().uuid(),
    senha: z.string().min(1).max(200),
    motivo: z.string().trim().min(5).max(1000),
  }).parse(input))
  .handler(async ({ data, context }): Promise<ResultadoRetorno> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { exigirAcesso, pode } = await import("@/lib/edge/permissao");
    const acesso = await exigirAcesso(getRequest(), c => c.tipo === "usuario" && pode(c, PERMISSAO_RETORNO_APROVACAO));
    if (!acesso.ok || acesso.chamador.tipo !== "usuario") {
      return { ok: false, erro: "Seu perfil não possui permissão para retornar a cotação. Solicite o retorno a um usuário autorizado." };
    }
    const { senhaUsuarioConfere } = await import("./senhaUsuario.server");
    if (!(await senhaUsuarioConfere(acesso.chamador.usuario.id, data.senha))) {
      return { ok: false, erro: "Senha incorreta. A cotação não foi alterada." };
    }

    // Leituras e gravação com a sessão do usuário: o escopo de clientes e a regra do banco continuam valendo.
    const { data: cotacao, error } = await context.supabase.from("cotacoes_compras").select("id, status").eq("id", data.cotacaoId).maybeSingle();
    if (error || !cotacao) return { ok: false, erro: "Cotação não encontrada." };
    if (cotacao.status !== STATUS_ORIGEM_RETORNO) {
      return { ok: false, erro: `A cotação não está mais em ${STATUS_ORIGEM_RETORNO}. Atualize a tela.` };
    }
    const { data: ordens, error: erroOrdens } = await context.supabase.from("pedidos_compra").select("id").eq("cotacao_id", data.cotacaoId).limit(1);
    if (erroOrdens) return { ok: false, erro: "Não foi possível conferir as ordens de compra desta cotação." };
    if (ordens.length > 0) return { ok: false, erro: "Esta cotação já possui ordem de compra emitida e não pode retornar para aprovação." };

    const { data: alteradas, error: erroGravacao } = await context.supabase.from("cotacoes_compras")
      .update({ status: STATUS_DESTINO_RETORNO })
      .eq("id", data.cotacaoId).eq("status", STATUS_ORIGEM_RETORNO).select("id");
    if (erroGravacao) {
      console.error("[retorno-cotacao] falha ao gravar", erroGravacao);
      return { ok: false, erro: erroGravacao.code === "42501" ? erroGravacao.message : "Não foi possível retornar a cotação. Tente novamente." };
    }
    if (!alteradas || alteradas.length === 0) return { ok: false, erro: "A cotação foi alterada por outro usuário. Atualize a tela." };
    return { ok: true };
  });
