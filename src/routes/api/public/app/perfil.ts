import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { PerfilApp } from "@/lib/api-schemas/sgm-app";
import { temModulo, temModuloPrefixo, usuarioAtual } from "@/lib/sgmApp.server";

export const Route = createFileRoute("/api/public/app/perfil")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "obterPerfilSgm",
        output: PerfilApp,
        handler: async ({ supabase }) => {
          const usuario = await usuarioAtual(supabase);
          const [verSolicitacoes, verOrdens, aprovar] = await Promise.all([
            temModuloPrefixo(supabase, "solicitacao_servicos"),
            temModuloPrefixo(supabase, "ordem_servico"),
            temModulo(supabase, "solicitacao_servicos.status.aprovada"),
          ]);
          const limite = Number(usuario.limite_aprovacao_os ?? 0);
          return {
            nome: usuario.nome ?? "",
            email: usuario.email ?? "",
            verSolicitacoes,
            verOrdens,
            aprovarSolicitacoes: aprovar && Number.isFinite(limite) && limite > 0,
            limiteAprovacaoOs: Number.isFinite(limite) ? limite : 0,
          };
        },
      }),
    ),
  },
});
