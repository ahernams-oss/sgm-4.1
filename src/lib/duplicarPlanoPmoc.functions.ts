import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { duplicarPlanoPmocSchema } from "./duplicarPlanoPmoc";

const sessaoDuplicacao = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export const duplicarPlanoPmoc = createServerFn({ method: "POST" })
  .middleware([sessaoDuplicacao, requireSupabaseAuth])
  .inputValidator((input) => duplicarPlanoPmocSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { executarDuplicacaoPlanoPmoc } = await import("./duplicarPlanoPmoc.server");
    return executarDuplicacaoPlanoPmoc(context.supabase, data);
  });