import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const sessaoPortalEnvio = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export const enviarCartoesAoPortal = createServerFn({ method: "POST" })
  .middleware([sessaoPortalEnvio, requireSupabaseAuth])
  .inputValidator(input => z.object({ cartaoIds: z.array(z.string().uuid()).min(1).max(1000) }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: quantidade, error } = await context.supabase.rpc("sgm_enviar_cartoes_portal", { _cartao_ids: data.cartaoIds });
    if (error) throw new Error("Não foi possível enviar os cartões ao portal. Confira sua permissão e o acesso aos clientes.");
    return { quantidade: quantidade as number };
  });