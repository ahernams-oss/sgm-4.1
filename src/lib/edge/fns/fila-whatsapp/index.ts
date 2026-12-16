import { createDenoSlot } from "@/lib/edge/deno-shim";
const __slot = createDenoSlot();
const serve = __slot.serve;
const Deno = __slot.Deno;
import { createClient } from "@supabase/supabase-js";
import { exigirAcesso, podeModulo, MODULOS_MENSAGENS } from "@/lib/edge/permissao";
import { telefoneCadastrado, MSG_DESTINO_NAO_CADASTRADO } from "@/lib/edge/fns/_shared/destinatarios";
import { destinoWhatsApp, enviarTextoPlugSend } from "@/lib/edge/fns/_shared/plugsend";
import { intervaloEnvioWhatsAppSegundos, tomarVezWhatsApp } from "@/lib/whatsappPacing";
// Fila de WhatsApp: a tela inclui a mensagem e recebe na hora a previsão de envio; o envio
// acontece depois, uma mensagem por chamada de "processar", sempre respeitando o intervalo de
// segurança. A mensagem fica guardada no banco, então não se perde se a tela for fechada.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const MAX_ITENS = 5;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() && v.length <= max ? v : null);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const acesso = await exigirAcesso(req, (c) => podeModulo(c, ...MODULOS_MENSAGENS));
  if (!acesso.ok) return acesso.resposta;

  try {
    const banco = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const corpo = await req.json().catch(() => ({}));

    if (corpo?.acao === "enfileirar") {
      const itens: unknown[] = Array.isArray(corpo.itens) ? corpo.itens : [];
      if (itens.length === 0 || itens.length > MAX_ITENS) return json({ success: false, error: "Informe de 1 a 5 mensagens." }, 400);
      const chamador = acesso.chamador;
      const criadoPor = chamador.tipo === "usuario" && UUID.test(String(chamador.usuario.id)) ? String(chamador.usuario.id) : null;
      const resultados: { success: boolean; id?: string; previstoPara?: string; error?: string }[] = [];
      for (const bruto of itens) {
        const item = (bruto ?? {}) as Record<string, unknown>;
        const mensagem = texto(item["mensagem"], 4000);
        const origem = texto(item["origem"], 60);
        const referencia = typeof item["referencia"] === "string" ? item["referencia"].slice(0, 120) : "";
        const destino = destinoWhatsApp(item["telefone"]);
        if (!mensagem || !origem || !destino) { resultados.push({ success: false, error: "Telefone, mensagem e origem são obrigatórios." }); continue; }
        if (!(await telefoneCadastrado(destino))) { resultados.push({ success: false, error: MSG_DESTINO_NAO_CADASTRADO }); continue; }
        const { data, error } = await banco.rpc("sgm_fila_whatsapp_incluir", {
          _telefone: destino, _mensagem: mensagem, _origem: origem, _referencia: referencia,
          _criado_por: criadoPor, _segundos: intervaloEnvioWhatsAppSegundos(),
        });
        const linha = Array.isArray(data) ? data[0] : data;
        if (error || !linha?.id) {
          console.error("fila-whatsapp: falha ao incluir", error?.message);
          resultados.push({ success: false, error: "Não foi possível colocar a mensagem na fila." });
        } else {
          resultados.push({ success: true, id: linha.id, previstoPara: linha.previsto_para });
        }
      }
      return json({ success: true, itens: resultados });
    }

    if (corpo?.acao === "processar") {
      const token = Deno.env.get("PLUGSEND_TOKEN");
      if (!token) throw new Error("PLUGSEND_TOKEN não configurado");
      const { data, error } = await banco.rpc("sgm_fila_whatsapp_reservar");
      if (error) throw new Error(error.message);
      const linha = Array.isArray(data) ? data[0] : data;
      if (!linha?.id) return json({ success: true, vazia: true });

      // A vez só é tomada com uma mensagem em mãos; se a fila não liberou, a mensagem volta
      // a aguardar com a previsão corrigida, sem prender a requisição.
      let livreEm: number | null;
      try {
        livreEm = await tomarVezWhatsApp();
      } catch (e) {
        await banco.from("whatsapp_fila").update({ status: "pendente", reservado_ate: null }).eq("id", linha.id).eq("status", "enviando");
        throw e;
      }
      if (livreEm !== null) {
        await banco.from("whatsapp_fila")
          .update({ status: "pendente", reservado_ate: null, previsto_para: new Date(livreEm).toISOString(), updated_at: new Date().toISOString() })
          .eq("id", linha.id).eq("status", "enviando");
        return json({ success: true, esperaMs: Math.max(1000, livreEm - Date.now()) });
      }

      let erro: string | null = null;
      try {
        await enviarTextoPlugSend(token, linha.telefone, linha.mensagem);
      } catch (e) {
        erro = e instanceof Error ? e.message : "Falha no envio.";
        console.error("fila-whatsapp: envio recusado", erro);
      }
      const agora = new Date().toISOString();
      const { error: erroGravacao } = await banco.from("whatsapp_fila")
        .update(erro
          ? { status: "falhou", erro: erro.slice(0, 500), reservado_ate: null, updated_at: agora }
          : { status: "enviado", enviado_em: agora, erro: null, reservado_ate: null, updated_at: agora })
        .eq("id", linha.id);
      if (erroGravacao) console.error("fila-whatsapp: falha ao registrar o resultado", erroGravacao.message);
      return json({ success: true, processado: { id: linha.id, enviado: !erro } });
    }

    return json({ success: false, error: "Ação inválida." }, 400);
  } catch (error: unknown) {
    console.error("fila-whatsapp error:", error);
    return json({ success: false, error: error instanceof Error ? error.message : "Erro desconhecido" }, 500);
  }
});

export default __slot.dispatch;
