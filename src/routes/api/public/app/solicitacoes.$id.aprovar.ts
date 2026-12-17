import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { PRIORIDADES_SS, SITUACAO_AGUARDANDO, bloqueioAprovacaoSS, dadosAprovacaoSS } from "@/lib/aprovacaoSsApp";
import { auditarApp, temModulo, usuarioAtual } from "@/lib/sgmApp.server";

export const Route = createFileRoute("/api/public/app/solicitacoes/$id/aprovar")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "aprovarSolicitacao",
        input: z.object({
          id: z.uuid(),
          prioridade: z.enum(PRIORIDADES_SS),
          ressalva: z.string().trim().max(2000).optional(),
        }),
        output: z.object({
          situacao: z.string(),
          ordemNumero: z.string(),
          // "enviado", "falhou" ou "" quando a prioridade não é Emergencial.
          avisoEmergencia: z.string(),
        }),
        handler: async ({ input, supabase, request }) => {
          const [usuario, permissao] = await Promise.all([
            usuarioAtual(supabase),
            temModulo(supabase, "solicitacao_servicos.status.aprovada"),
          ]);
          const { data: ss, error } = await supabase
            .from("solicitacoes_servicos")
            .select("*")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!ss) throw apiError(404, "Solicitação não encontrada ou sem acesso.");
          const bloqueio = bloqueioAprovacaoSS(ss.situacao, permissao, usuario.limite_aprovacao_os);
          if (bloqueio) throw apiError(ss.situacao === SITUACAO_AGUARDANDO ? 403 : 409, bloqueio);

          const dados = dadosAprovacaoSS(ss, usuario, input.prioridade, input.ressalva ?? "", new Date());
          // A condição na situação impede que duas pessoas aprovem a mesma SS e abram duas O.S.
          const { data: aprovada, error: erroSS } = await supabase
            .from("solicitacoes_servicos")
            .update(dados.solicitacao)
            .eq("id", ss.id)
            .eq("situacao", SITUACAO_AGUARDANDO)
            .select("*")
            .maybeSingle();
          if (erroSS) throw erroSS;
          if (!aprovada) throw apiError(409, "Esta solicitação não está mais aguardando aprovação.");

          const { data: ordem, error: erroOS } = await supabase
            .from("ordens_servico")
            .insert(dados.ordem)
            .select("id, numero, created_at")
            .single();
          if (erroOS || !ordem) {
            // Sem O.S., a SS volta a aguardar aprovação para não ficar aprovada sem ordem.
            const { error: erroVolta } = await supabase
              .from("solicitacoes_servicos")
              .update({
                situacao: ss.situacao,
                prioridade: ss.prioridade,
                ressalva_aprovacao: ss.ressalva_aprovacao,
                historico: ss.historico,
              })
              .eq("id", ss.id);
            console.error("[app] O.S. não criada na aprovação", erroOS, erroVolta);
            throw apiError(
              409,
              erroVolta
                ? "A solicitação foi aprovada, mas a Ordem de Serviço não foi criada. Confira no SGM."
                : "Não foi possível criar a Ordem de Serviço. A solicitação continua aguardando aprovação.",
            );
          }

          await auditarApp(request, {
            modulo: "solicitacoes_servicos", acao: "update", entidadeId: ss.id,
            descricao: `Nº ${ss.numero} (aprovada pelo aplicativo)`, antes: ss, depois: aprovada,
          });
          await auditarApp(request, {
            modulo: "ordens_servico", acao: "insert", entidadeId: ordem.id,
            descricao: `Nº ${ordem.numero} (aberta pelo aplicativo)`, depois: { ...dados.ordem, id: ordem.id, numero: ordem.numero },
          });

          let avisoEmergencia = "";
          if (input.prioridade === "Emergencial") {
            try {
              const { avisarSSEmergencial } = await import("@/lib/notificacaoSSEmergencial.server");
              await avisarSSEmergencial(supabase, ss.id, process.env["PLUGSEND_TOKEN"]);
              avisoEmergencia = "enviado";
            } catch (erro) {
              console.error("[app] aviso de emergência não confirmado", erro);
              avisoEmergencia = "falhou";
            }
          }
          const { formatNumeroAno } = await import("@/lib/formatNumero");
          return { situacao: "Aprovada", ordemNumero: formatNumeroAno(ordem.numero, ordem.created_at), avisoEmergencia };
        },
      }),
    ),
  },
});
