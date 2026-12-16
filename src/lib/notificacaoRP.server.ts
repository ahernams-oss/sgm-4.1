import type { SupabaseClient } from "@supabase/supabase-js";
import { destinosRequisicao } from "./eventosRecrutamento";
import { aguardarEnvioWhatsApp, esperarVezWhatsApp } from "./whatsappPacing";

/** Espera máxima por destino quando a tela acompanha o envio em etapas. */
const ESPERA_MAXIMA_ETAPA_MS = 20_000;

export type ResultadoNotificacaoRP = {
  success: boolean;
  avisos: string[];
  /** Só no envio em etapas: próximo destino a enviar; null quando terminou. */
  proximo?: number | null;
  /** Só no envio em etapas: quanto falta para a fila liberar o destino `proximo`. */
  esperaMs?: number;
};

// Called only after caller authentication, or by the already-authenticated portal handler.
// Sem `etapa`, envia a todos os destinos aguardando o intervalo dentro da chamada.
// Com `etapa` (pedidos da tela), envia só o destino indicado e, se a fila não liberar logo,
// devolve quanto falta em vez de manter a requisição aberta até estourar o tempo.
export async function notificarRpServidor(
  db: SupabaseClient, requisicaoId: string, mensagem: string, etapa?: { indice: number },
): Promise<ResultadoNotificacaoRP> {
  const { data: req, error } = await db.from("requisicoes")
    .select("solicitante_usuario_id, aprovado_por").eq("id", requisicaoId).maybeSingle();
  if (error || !req) throw new Error("Requisição não encontrada para notificação.");
  const { data: empresa, error: erroEmpresa } = await db.from("empresa")
    .select("whatsapp_selecao").limit(1).maybeSingle();
  if (erroEmpresa) throw new Error("Não foi possível consultar o WhatsApp Seleção.");
  let telefone = "";
  if (req.solicitante_usuario_id) {
    const { data: usuario, error: erroUsuario } = await db.from("usuarios")
      .select("telefone").eq("id", req.solicitante_usuario_id).maybeSingle();
    if (erroUsuario) throw new Error("Não foi possível consultar o telefone do solicitante.");
    telefone = usuario?.telefone || "";
  }
  // Approver is stored by name; only notify when exactly one active user matches.
  let telefoneAprovador = "";
  const aprovador = String(req.aprovado_por || "").trim();
  if (aprovador) {
    const { data: aprovadores } = await db.from("usuarios")
      .select("telefone").ilike("nome", aprovador).limit(2);
    if (aprovadores?.length === 1) telefoneAprovador = aprovadores[0].telefone || "";
  }
  const avisos: string[] = [];
  if (!destinosRequisicao(empresa?.whatsapp_selecao || "", "").length)
    avisos.push("WhatsApp Seleção não cadastrado ou inválido.");
  if (!destinosRequisicao("", telefone).length)
    avisos.push("Solicitante sem telefone válido ou sem vínculo identificado com o cadastro de usuários.");
  const token = process.env["PLUGSEND_TOKEN"];
  if (!token) return { success: false, avisos: [...avisos, "Serviço de WhatsApp não configurado."] };
  if (aprovador && !destinosRequisicao("", telefoneAprovador).length)
    avisos.push("Aprovador sem telefone válido no cadastro de usuários.");
  const todos = [...new Set([
    ...destinosRequisicao(empresa?.whatsapp_selecao || "", telefone),
    ...destinosRequisicao("", telefoneAprovador),
  ])];
  let destinos = todos;
  let proximo: number | null | undefined;
  if (etapa) {
    // Avisos de cadastro aparecem uma vez só, na primeira etapa.
    if (etapa.indice > 0) avisos.length = 0;
    if (etapa.indice >= todos.length) return { success: avisos.length === 0, avisos, proximo: null };
    let esperaMs: number;
    try {
      esperaMs = await esperarVezWhatsApp(ESPERA_MAXIMA_ETAPA_MS);
    } catch {
      return { success: false, avisos: [...avisos, "Envio dos avisos não confirmado; não reenviado automaticamente."], proximo: null };
    }
    if (esperaMs > 0) return { success: false, avisos, proximo: etapa.indice, esperaMs };
    destinos = [todos[etapa.indice]];
    proximo = etapa.indice + 1 < todos.length ? etapa.indice + 1 : null;
  }
  for (const destino of destinos) {
    try {
      if (!etapa) await aguardarEnvioWhatsApp();
      const response = await fetch("https://plugsend.uazapi.com/send/text", {
        method: "POST", headers: { "Content-Type": "application/json", token },
        body: JSON.stringify({ number: destino, text: mensagem, linkPreview: false }),
        signal: AbortSignal.timeout(12000),
      });
      const body = await response.text();
      if (!response.ok) {
        console.error(`RP WhatsApp provider [${response.status}]: ${body}`);
        avisos.push("Não foi possível enviar um dos avisos pelo WhatsApp; confira a conexão do serviço.");
        continue;
      }
      const result = JSON.parse(body);
      if (result.success === false || result.error) avisos.push("O serviço recusou um dos avisos pelo WhatsApp.");
    } catch {
      avisos.push("Envio de um dos avisos não confirmado; não reenviado automaticamente.");
    }
  }
  return etapa ? { success: avisos.length === 0, avisos, proximo } : { success: avisos.length === 0, avisos };
}