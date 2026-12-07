import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const sessaoPainel = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export const carregarPainelSmart = createServerFn({ method: "GET" })
  .middleware([sessaoPainel, requireSupabaseAuth])
  .inputValidator(d => z.object({ cliente: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: permitido, error } = await context.supabase.rpc("has_module_prefix", { _prefixo: "painel_smart_ssos" });
    if (error || permitido !== true) throw new Error("Sem autorização no perfil para acompanhar este painel.");
    const { lerPainelSmart } = await import("./painelSmartSsOs.server");
    return lerPainelSmart(context.supabase, data.cliente);
  });