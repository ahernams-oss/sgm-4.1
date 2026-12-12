import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const sessaoCesta = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sua sessão expirou. Entre novamente.");
  return next({ headers: { Authorization: `Bearer ${data.session.access_token}` } });
});

export const enviarCartaoCesta = createServerFn({ method: "POST" })
  .middleware([sessaoCesta, requireSupabaseAuth])
  .inputValidator(input => z.object({ cartaoId: z.string().uuid(), esperaCartaoSegundos: z.number().int().min(10).max(36) }).strict().parse(input))
  .handler(async ({ data, context }) => {
    let logo: string | null = null;
    try {
      const resposta = await fetch(new URL("/Logo_Lasant.png", getRequest().url), { signal: AbortSignal.timeout(3000) });
      if (resposta.ok && resposta.headers.get("content-type")?.includes("image/png")) {
        const bytes = await resposta.arrayBuffer();
        if (bytes.byteLength < 500000) logo = `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
      }
    } catch { /* Branded text fallback; no card or pickup mutation. */ }
    const { enviarCartaoCestaServidor } = await import("./cestaWhatsapp.server");
    return enviarCartaoCestaServidor(context.supabase, data.cartaoId, process.env["PLUGSEND_TOKEN"], logo, data.esperaCartaoSegundos);
  });