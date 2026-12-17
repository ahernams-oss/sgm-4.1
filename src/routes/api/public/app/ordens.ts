import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { FiltroLista, OrdemResumo } from "@/lib/api-schemas/sgm-app";
import { COLUNAS_OS, filtroBusca, resumoOS, temModuloPrefixo } from "@/lib/sgmApp.server";

export const Route = createFileRoute("/api/public/app/ordens")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listarOrdens",
        input: FiltroLista,
        output: z.object({ ordens: z.array(OrdemResumo) }),
        handler: async ({ input, supabase }) => {
          if (!(await temModuloPrefixo(supabase, "ordem_servico"))) {
            throw apiError(403, "Seu perfil não dá acesso às ordens de serviço.");
          }
          let consulta = supabase.from("ordens_servico").select(COLUNAS_OS);
          if (input.situacao) consulta = consulta.eq("situacao", input.situacao);
          const { numero, termo } = filtroBusca(input.busca);
          if (numero !== undefined) consulta = consulta.eq("numero", numero);
          if (termo) consulta = consulta.or(`cliente_nome.ilike.%${termo}%,descricao_servicos.ilike.%${termo}%`);
          const { data, error } = await consulta.order("created_at", { ascending: false }).limit(60);
          if (error) throw error;
          return { ordens: data.map(resumoOS) };
        },
      }),
    ),
  },
});
