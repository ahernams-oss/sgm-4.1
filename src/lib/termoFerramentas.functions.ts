import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PERMISSAO_ASSINAR_ENTREGA, conteudoAssinaturaEntrega, erroAssinaturaEntrega, idsFerramentasDoVinculo } from "./termoFerramentas";

const sessaoTermo = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export type ResultadoAssinaturaEntrega = { ok: true } | { ok: false; erro: string };

/** Assina o termo como responsável pela entrega: o signatário é sempre o usuário da sessão, nunca um ID enviado pela tela. */
export const assinarEntregaTermo = createServerFn({ method: "POST" })
  .middleware([sessaoTermo, requireSupabaseAuth])
  .inputValidator(input => z.object({
    vinculoId: z.string().uuid(),
    senha: z.string().min(1).max(200),
    aceite: z.literal(true),
  }).parse(input))
  .handler(async ({ data, context }): Promise<ResultadoAssinaturaEntrega> => {
    const permissao = await context.supabase.rpc("has_module", { _modulo: PERMISSAO_ASSINAR_ENTREGA });
    if (permissao.error) return { ok: false, erro: "Não foi possível conferir sua permissão agora. Tente novamente." };
    if (permissao.data !== true) return { ok: false, erro: "Seu perfil não possui permissão para assinar a entrega de ferramentas." };
    const usuario = await context.supabase.rpc("current_usuario_id");
    const usuarioId = typeof usuario.data === "string" ? usuario.data : "";
    if (usuario.error || !usuarioId) return { ok: false, erro: "Usuário do SGM não identificado. Saia e entre novamente." };

    const { senhaUsuarioConfere } = await import("./senhaUsuario.server");
    if (!(await senhaUsuarioConfere(usuarioId, data.senha))) return { ok: false, erro: "Senha incorreta. O termo não foi assinado." };

    // Leitura com a sessão do usuário: só assina o termo que ele enxerga pelas regras de acesso.
    const { data: vinculo, error } = await (context.supabase as any).from("ferramentas_vinculos")
      .select("id, ferramenta_id, ferramentas_ids, funcionario_id, data_vinculo, status, entrega_assinado_em")
      .eq("id", data.vinculoId).maybeSingle();
    if (error) return { ok: false, erro: "Não foi possível carregar o termo." };
    const erro = erroAssinaturaEntrega(vinculo);
    if (erro) return { ok: false, erro };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cadastro } = await supabaseAdmin.from("usuarios").select("nome, cargo_id").eq("id", usuarioId).maybeSingle();
    if (!cadastro?.nome) return { ok: false, erro: "Usuário do SGM não identificado. Saia e entre novamente." };
    let cargo = "";
    if (cadastro.cargo_id) {
      const { data: c } = await supabaseAdmin.from("cargos").select("nome").eq("id", cadastro.cargo_id).maybeSingle();
      cargo = String(c?.nome ?? "");
    }

    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip = (getRequestHeader("cf-connecting-ip") || getRequestHeader("x-forwarded-for")?.split(",")[0] || "").trim();
    const assinadoEm = new Date().toISOString();
    const bytes = new TextEncoder().encode(conteudoAssinaturaEntrega({
      vinculoId: data.vinculoId, usuarioId, funcionarioId: String(vinculo.funcionario_id ?? ""),
      ferramentasIds: idsFerramentasDoVinculo(vinculo), dataVinculo: String(vinculo.data_vinculo ?? ""), assinadoEm, ip,
    }));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();

    // A gravação usa a credencial do servidor porque o banco bloqueia esses campos para as telas.
    const { data: gravado, error: erroGravacao } = await (supabaseAdmin as any).from("ferramentas_vinculos").update({
      entrega_assinado_em: assinadoEm, entrega_usuario_id: usuarioId, entrega_nome: cadastro.nome,
      entrega_cargo: cargo, entrega_ip: ip, entrega_hash: hash,
    }).eq("id", data.vinculoId).eq("status", "Ativo").is("entrega_assinado_em", null).select("id");
    if (erroGravacao) {
      console.error("[termo-ferramentas] falha ao gravar a assinatura da entrega", erroGravacao);
      return { ok: false, erro: "Não foi possível registrar a assinatura. Tente novamente." };
    }
    if (!gravado?.length) return { ok: false, erro: "A entrega deste termo já foi assinada." };
    return { ok: true };
  });
