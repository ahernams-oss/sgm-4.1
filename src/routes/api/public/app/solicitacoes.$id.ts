import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { SolicitacaoDetalhe } from "@/lib/api-schemas/sgm-app";
import { bloqueioAprovacaoSS } from "@/lib/aprovacaoSsApp";
import { detalheSSExtras, resumoSS, temModulo, temModuloPrefixo, usuarioAtual } from "@/lib/sgmApp.server";

export const Route = createFileRoute("/api/public/app/solicitacoes/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "obterSolicitacao",
        input: z.object({ id: z.uuid() }),
        output: SolicitacaoDetalhe,
        handler: async ({ input, supabase }) => {
          if (!(await temModuloPrefixo(supabase, "solicitacao_servicos"))) {
            throw apiError(403, "Seu perfil não dá acesso às solicitações de serviço.");
          }
          const { data, error } = await supabase
            .from("solicitacoes_servicos")
            .select("*")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Solicitação não encontrada ou sem acesso.");
          const [usuario, permissao] = await Promise.all([
            usuarioAtual(supabase),
            temModulo(supabase, "solicitacao_servicos.status.aprovada"),
          ]);
          const bloqueio = bloqueioAprovacaoSS(data.situacao, permissao, usuario.limite_aprovacao_os);
          return {
            ...resumoSS(data),
            ...detalheSSExtras(data),
            podeAprovar: bloqueio === null,
            motivoSemAprovacao: bloqueio ?? "",
          };
        },
      }),
    ),
  },
});
