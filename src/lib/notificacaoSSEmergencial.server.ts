import type { SupabaseClient } from "@supabase/supabase-js";
import { setorDaSolicitacaoEhCritico } from "./notificacaoSSEmergencial";
import { aguardarEnvioWhatsApp } from "./whatsappPacing";

// Only called with the authenticated user's RLS-scoped client after authorization.
export async function avisarSSEmergencial(db: SupabaseClient, solicitacaoId: string, token: string | undefined, motivo: "aprovacao" | "setor-critico" = "aprovacao") {
  const { data: ss, error } = await db.from("solicitacoes_servicos")
    .select("numero,created_at,cliente_id,cliente_nome,local_id,pavimento_id,setor_id,local_descricao,pavimento_descricao,setor_descricao,descricao_servicos,solicitante_nome,situacao,prioridade")
    .eq("id", solicitacaoId).maybeSingle();
  if (error || !ss) throw new Error("Solicitação não encontrada ou sem acesso.");
  if (motivo === "aprovacao" && (ss.situacao !== "Aprovada" || ss.prioridade !== "Emergencial")) {
    throw new Error("O aviso exige uma solicitação aprovada como Emergencial.");
  }
  const { data: cliente, error: erroCliente } = await db.from("clientes")
    .select("nome,grupo_whatsapp_emergencia,locais").eq("id", ss.cliente_id).maybeSingle();
  if (erroCliente || !cliente) throw new Error("Cliente não encontrado ou sem acesso.");
  if (motivo === "setor-critico" && !setorDaSolicitacaoEhCritico(cliente.locais, ss)) {
    return { success: true, skipped: true };
  }
  const destino = String(cliente.grupo_whatsapp_emergencia ?? "").trim();
  if (!/^\d{8,40}(?:-\d{8,12})?@g\.us$/.test(destino)) {
    throw new Error("Grupo de WhatsApp para Emergência não cadastrado ou JID inválido no cliente.");
  }
  if (!token) throw new Error("Serviço de WhatsApp não configurado.");
  const ano = String(ss.created_at ?? "").slice(0, 4);
  const mensagem = [
    motivo === "setor-critico"
      ? "🚨 *NOVA SOLICITAÇÃO DE SERVIÇOS EM SETOR CRÍTICO*"
      : "🚨 *SOLICITAÇÃO DE SERVIÇOS EMERGENCIAL APROVADA*",
    `SS: ${String(ss.numero).padStart(2, "0")}${ano ? `-${ano}` : ""}`,
    `Cliente: ${cliente.nome || ss.cliente_nome || "—"}`,
    `Local: ${ss.local_descricao || "—"}`,
    `Pavimento: ${ss.pavimento_descricao || "—"}`,
    `Setor: ${ss.setor_descricao || "—"}`,
    `Solicitante: ${ss.solicitante_nome || "—"}`,
    motivo === "setor-critico"
      ? `Situação: ${ss.situacao || "Aguardando aprovação"} — aviso por setor crítico`
      : "Prioridade: Emergencial — atendimento imediato",
    `Serviço: ${String(ss.descricao_servicos || "—").slice(0, 2500)}`,
    "— SGM Lasant",
  ].join("\n");
  // Somente a aprovação emergencial é imediata; abertura em setor crítico entra na fila.
  if (motivo !== "aprovacao") await aguardarEnvioWhatsApp(db);
  const response = await fetch("https://plugsend.uazapi.com/send/text", {
    method: "POST", headers: { "Content-Type": "application/json", token },
    body: JSON.stringify({ number: destino, text: mensagem, linkPreview: false }),
    signal: AbortSignal.timeout(12000),
  });
  const body = await response.text();
  if (!response.ok) {
    console.error(`SS emergencial WhatsApp [${response.status}]: ${body}`);
    throw new Error(`WhatsApp recusou o aviso [${response.status}]: ${body}`);
  }
  const resultado = JSON.parse(body);
  if (resultado.success === false || resultado.error) {
    throw new Error(`WhatsApp recusou o aviso: ${body}`);
  }
  return { success: true };
}