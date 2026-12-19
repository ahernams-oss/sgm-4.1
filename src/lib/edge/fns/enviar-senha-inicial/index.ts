import { createDenoSlot } from "@/lib/edge/deno-shim";
const __slot = createDenoSlot();
const serve = __slot.serve;
const Deno = __slot.Deno;
import { createClient } from "@supabase/supabase-js";
import * as bcrypt from "@/lib/edge/bcrypt";
import { exigirAcesso, pode, temAcessoTotal, usuarioSgmPorId } from "@/lib/edge/permissao";
import { destinoWhatsApp, enviarTextoPlugSend } from "@/lib/edge/fns/_shared/plugsend";
import { corpoAguardando, impressaoEnvio, vezDoEnvio } from "@/lib/edge/fns/_shared/vez-whatsapp";
import { erroSeguroEnvioSenha, mensagemSenhaInicial, telefoneValidoParaSenha } from "@/lib/senhaInicialWhatsapp";

// Envia a senha inicial ao telefone cadastrado do próprio usuário.
// - O destino e o texto são definidos aqui: a tela só informa o usuário e a senha.
// - A senha precisa ser a que está gravada (hash), então a função não serve para mandar
//   texto livre nem uma senha que não vale.
// - Nada do corpo é registrado: sem fila, sem auditoria com conteúdo e sem log do erro bruto
//   do provedor, que pode repetir a mensagem.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const acesso = await exigirAcesso(req, (c) => pode(c, "usuarios.criar", "usuarios.editar", "usuarios.resetar_senha"));
  if (!acesso.ok) return acesso.resposta;

  try {
    const body = await req.json().catch(() => ({}));
    const userId = String(body?.userId ?? "").trim();
    const senha = String(body?.senha ?? "");
    if (!userId || !senha || senha.length > 128) {
      return json({ success: false, error: "Usuário e senha são obrigatórios." }, 400);
    }

    const alvo = await usuarioSgmPorId(userId);
    if (!alvo) return json({ success: false, error: "Usuário não encontrado." }, 404);
    if (alvo.acessoTotal && !temAcessoTotal(acesso.chamador)) {
      return json({ success: false, error: "Só quem tem acesso total pode enviar a senha deste usuário." }, 403);
    }

    const token = Deno.env.get("PLUGSEND_TOKEN");
    if (!token) return json({ success: false, error: "Envio de WhatsApp não configurado." }, 500);

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [{ data: usuario, error: erroUsuario }, { data: credencial, error: erroCredencial }] = await Promise.all([
      db.from("usuarios").select("nome, email, telefone").eq("id", userId).maybeSingle(),
      db.from("usuarios_credenciais").select("senha").eq("usuario_id", userId).maybeSingle(),
    ]);
    if (erroUsuario || erroCredencial || !usuario) {
      console.error("[enviar-senha-inicial] falha ao ler o cadastro", erroUsuario?.code ?? erroCredencial?.code ?? "sem linha");
      return json({ success: false, error: "Não foi possível ler o cadastro do usuário." }, 500);
    }

    const hash = String(credencial?.senha ?? "");
    if (!hash || !bcrypt.compareSync(senha, hash)) {
      return json({ success: false, error: "A senha informada não é a senha atual deste usuário. Salve a senha antes de enviar." }, 409);
    }
    if (!telefoneValidoParaSenha(usuario.telefone)) {
      return json({ success: false, error: "O usuário não tem um telefone com DDD cadastrado." }, 400);
    }

    // Intervalo de segurança entre mensagens; a identificação da vez não leva a senha.
    const vez = await vezDoEnvio({
      etapa: "texto",
      impressao: await impressaoEnvio(["senha-inicial", userId]),
      bloquear: acesso.chamador.tipo === "servico",
    });
    if (!vez.pronto) return json(corpoAguardando(vez), 202);

    try {
      await enviarTextoPlugSend(
        token,
        destinoWhatsApp(usuario.telefone),
        mensagemSenhaInicial({ nome: String(usuario.nome ?? ""), email: String(usuario.email ?? ""), senha }),
      );
    } catch (e) {
      const seguro = erroSeguroEnvioSenha(e);
      console.error(`[enviar-senha-inicial] usuário ${userId}: ${seguro}`);
      return json({ success: false, error: seguro });
    }
    return json({ success: true });
  } catch {
    // O erro bruto não é registrado: pode trazer o corpo da chamada.
    console.error("[enviar-senha-inicial] erro inesperado");
    return json({ success: false, error: "Não foi possível enviar a senha por WhatsApp." }, 500);
  }
});

export default __slot.dispatch;
