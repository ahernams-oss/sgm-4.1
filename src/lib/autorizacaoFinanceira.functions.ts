import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const sessaoAutorizacao = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export type ResultadoAutorizacaoAjuste = { ok: true; email: string; nome: string } | { ok: false; erro: string };

export const autorizarAjusteFinanceiro = createServerFn({ method: "POST" })
  .middleware([sessaoAutorizacao, requireSupabaseAuth])
  .inputValidator(input => z.object({
    email: z.string().trim().min(3).max(255),
    senha: z.string().min(1).max(200),
  }).parse(input))
  .handler(async ({ data, context }): Promise<ResultadoAutorizacaoAjuste> => {
    const solicitante = await context.supabase.rpc("current_usuario_id");
    if (solicitante.error || typeof solicitante.data !== "string" || !solicitante.data) {
      console.error("[autorizacao-financeira] solicitante não identificado", solicitante.error);
      return { ok: false, erro: "Não foi possível identificar o seu usuário. Saia e entre novamente no SGM." };
    }
    const { conferirSupervisor } = await import("./autorizacaoFinanceira.server");
    return conferirSupervisor(solicitante.data, data.email, data.senha);
  });
