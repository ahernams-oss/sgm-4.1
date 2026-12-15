import { createDenoSlot } from "@/lib/edge/deno-shim";
const __slot = createDenoSlot();
const serve = __slot.serve;
const Deno = __slot.Deno;
import { exigirAcesso, podeModulo, pode, MODULOS_MENSAGENS } from "@/lib/edge/permissao";
import { emailsCadastrados, telefoneCadastrado, sanitizarHtmlEmail, MSG_DESTINO_NAO_CADASTRADO } from "@/lib/edge/fns/_shared/destinatarios";
// deno-lint-ignore-file no-explicit-any
import { corsHeaders } from '@/lib/edge/cors';
import { corpoAguardando, impressaoEnvio, lerContinuacao, vezDoEnvio } from "@/lib/edge/fns/_shared/vez-whatsapp";

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const acesso = await exigirAcesso(req, (c) => podeModulo(c, ...MODULOS_MENSAGENS));
  if (!acesso.ok) return acesso.resposta;

  try {
    const token = Deno.env.get('PLUGSEND_TOKEN');
    if (!token) {
      return new Response(JSON.stringify({ success: false, error: 'PLUGSEND_TOKEN não configurado' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const { telefone, mensagem, documentUrl, documentFilename, continuar } = body as {
      continuar?: string;
      telefone?: string;
      mensagem?: string;
      documentUrl?: string;
      documentFilename?: string;
    };

    if (!telefone) {
      return new Response(JSON.stringify({ success: false, error: 'telefone obrigatório' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const numero = String(telefone).replace(/\D/g, '');
    if (!(await telefoneCadastrado(numero))) {
      return new Response(JSON.stringify({ success: false, error: MSG_DESTINO_NAO_CADASTRADO }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const results: any[] = [];

    // Chamadas da tela não ficam presas até o fim do intervalo: recebem a vez e voltam depois.
    const bloquear = acesso.chamador.tipo === "servico";
    const impressao = await impressaoEnvio([numero, mensagem, documentUrl, documentFilename]);
    const continuacao = await lerContinuacao(continuar, impressao);
    const aguardando = (vez: Parameters<typeof corpoAguardando>[0]) =>
      new Response(JSON.stringify(corpoAguardando(vez)), {
        status: 202,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });

    // 1) Envia texto (se houver)
    if (mensagem && mensagem.trim() && continuacao?.etapa !== 'documento') {
      const vez = await vezDoEnvio({ etapa: 'texto', impressao, continuacao, bloquear });
      if (!vez.pronto) return aguardando(vez);
      const r = await fetch('https://plugsend.uazapi.com/send/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', token },
        body: JSON.stringify({ number: numero, text: mensagem, linkPreview: true }),
      });
      const t = await r.text();
      if (!r.ok) {
        return new Response(JSON.stringify({ success: false, error: `PlugSend text [${r.status}]: ${t}` }), {
          status: r.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      try { results.push(JSON.parse(t)); } catch { results.push({ raw: t }); }
    }

    // 2) Envia documento (se houver)
    if (documentUrl) {
      const vez = await vezDoEnvio({ etapa: 'documento', impressao, continuacao, bloquear });
      if (!vez.pronto) return aguardando(vez);
      const r = await fetch('https://plugsend.uazapi.com/send/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', token },
        body: JSON.stringify({
          number: numero,
          type: 'document',
          file: documentUrl,
          docName: documentFilename || 'documento.pdf',
        }),
      });
      const t = await r.text();
      if (!r.ok) {
        return new Response(JSON.stringify({ success: false, error: `PlugSend media [${r.status}]: ${t}` }), {
          status: r.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      try { results.push(JSON.parse(t)); } catch { results.push({ raw: t }); }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ success: false, error: e?.message || String(e) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

export default __slot.dispatch;
