import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { OrdemDetalhe } from "@/lib/api-schemas/sgm-app";
import { detalheOSExtras, resumoOS, temModuloPrefixo } from "@/lib/sgmApp.server";

export const Route = createFileRoute("/api/public/app/ordens/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "obterOrdem",
        input: z.object({ id: z.uuid() }),
        output: OrdemDetalhe,
        handler: async ({ input, supabase }) => {
          if (!(await temModuloPrefixo(supabase, "ordem_servico"))) {
            throw apiError(403, "Seu perfil não dá acesso às ordens de serviço.");
          }
          const { data, error } = await supabase.from("ordens_servico").select("*").eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Ordem de Serviço não encontrada ou sem acesso.");
          return { ...resumoOS(data), ...detalheOSExtras(data) };
        },
      }),
    ),
  },
});
