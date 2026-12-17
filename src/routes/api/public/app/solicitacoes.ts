import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { FiltroLista, SolicitacaoResumo } from "@/lib/api-schemas/sgm-app";
import { COLUNAS_SS, filtroBusca, resumoSS, temModuloPrefixo } from "@/lib/sgmApp.server";

export const Route = createFileRoute("/api/public/app/solicitacoes")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listarSolicitacoes",
        input: FiltroLista,
        output: z.object({ solicitacoes: z.array(SolicitacaoResumo) }),
        handler: async ({ input, supabase }) => {
          if (!(await temModuloPrefixo(supabase, "solicitacao_servicos"))) {
            throw apiError(403, "Seu perfil não dá acesso às solicitações de serviço.");
          }
          let consulta = supabase.from("solicitacoes_servicos").select(COLUNAS_SS);
          if (input.situacao) consulta = consulta.eq("situacao", input.situacao);
          const { numero, termo } = filtroBusca(input.busca);
          if (numero !== undefined) consulta = consulta.eq("numero", numero);
          if (termo) consulta = consulta.or(`cliente_nome.ilike.%${termo}%,descricao_servicos.ilike.%${termo}%`);
          const { data, error } = await consulta.order("created_at", { ascending: false }).limit(60);
          if (error) throw error;
          return { solicitacoes: data.map(resumoSS) };
        },
      }),
    ),
  },
});
