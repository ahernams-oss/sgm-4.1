import { createDenoSlot } from "@/lib/edge/deno-shim";
const __slot = createDenoSlot();
const serve = __slot.serve;
const Deno = __slot.Deno;
import { emailsCadastrados, MSG_DESTINO_NAO_CADASTRADO } from "@/lib/edge/fns/_shared/destinatarios";
import { exigirAcesso, podeModulo, MODULOS_EMAIL_COMPRAS } from "@/lib/edge/permissao";
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { enviarComLog } from '../_shared/transactional-email-templates/log-send.ts'
import { createClient } from '@supabase/supabase-js'
import { emailsCompras, resumoRequisicao } from './resumoRequisicao'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/** E-mail que recebe cópia de todos os envios do módulo de Compras. */
const EMAIL_COPIA_COMPRAS = 'compras@lasant.com.br'

const TEMPLATES_PERMITIDOS = new Set([
  'cotacao-confirmation',
  'ordem-compra-confirmation',
])

const TEMPLATE_REQUISICAO_ABERTA = 'requisicao-compra-aberta'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Envia o resumo da solicitação de compra recém-aberta ao "E-mail Compras"
 * cadastrado nos dados da empresa. Vale só para a abertura (status Enviada).
 */
async function avisarRequisicaoAberta(requisicaoId: string): Promise<Response> {
  if (!UUID_RE.test(requisicaoId)) return json({ error: 'requisicaoId inválido' }, 400)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const [{ data: requisicao, error: erroReq }, { data: empresa, error: erroEmp }] = await Promise.all([
    db.from('requisicoes_compras').select('*').eq('id', requisicaoId).maybeSingle(),
    db.from('empresa').select('email_compras').limit(1).maybeSingle(),
  ])
  if (erroReq || erroEmp) {
    console.error('Falha ao ler dados da solicitação de compra', { erroReq: erroReq?.message, erroEmp: erroEmp?.message })
    return json({ error: 'Falha ao ler a solicitação' }, 500)
  }
  if (!requisicao) return json({ error: 'Solicitação não encontrada' }, 404)
  if (requisicao.status !== 'Enviada') return json({ success: false, reason: 'fora_da_abertura' })

  const destinos = emailsCompras(empresa?.email_compras)
  if (destinos.length === 0) return json({ success: false, reason: 'sem_email_compras' })

  const templateData = resumoRequisicao(requisicao)
  let enviados = 0
  for (const destino of destinos) {
    try {
      const r = await enviarComLog(TEMPLATE_REQUISICAO_ABERTA, destino, () =>
        sendTemplateEmail(TEMPLATE_REQUISICAO_ABERTA, destino, {
          templateData,
          idempotencyKey: `${TEMPLATE_REQUISICAO_ABERTA}-${requisicaoId}-${destinos.indexOf(destino)}`,
        })
      )
      if (r.sent) enviados++
    } catch (error) {
      console.error('Falha ao enviar resumo da solicitação de compra', {
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }
  if (enviados === 0) return json({ error: 'Falha ao enviar e-mail' }, 500)
  return json({ success: true })
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  // Exige usuário do SGM logado (ou o próprio servidor).
  const acesso = await exigirAcesso(req.clone(), (c) => podeModulo(c, ...MODULOS_EMAIL_COMPRAS))
  if (!acesso.ok) return acesso.resposta

  let templateName = ''
  let recipientEmail = ''
  let idempotencyKey = ''
  let templateData: Record<string, unknown> = {}
  try {
    const body = await req.json()
    templateName = String(body.templateName || '')
    // Solicitação de compra aberta: destino e conteúdo saem do banco, nunca do navegador.
    if (templateName === TEMPLATE_REQUISICAO_ABERTA) {
      return await avisarRequisicaoAberta(String(body.requisicaoId || ''))
    }
    recipientEmail = String(body.recipientEmail || '').trim()
    idempotencyKey = String(body.idempotencyKey || crypto.randomUUID())
    if (body.templateData && typeof body.templateData === 'object') {
      templateData = Object.fromEntries(Object.entries(body.templateData).map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 2000) : v]))
    }
  } catch {
    return json({ error: 'Invalid JSON in request body' }, 400)
  }

  if (!TEMPLATES_PERMITIDOS.has(templateName)) {
    return json({ error: 'templateName inválido' }, 400)
  }
  if (!EMAIL_RE.test(recipientEmail)) {
    return json({ error: 'recipientEmail inválido' }, 400)
  }
  if (!(await emailsCadastrados(recipientEmail))) {
    return new Response(JSON.stringify({ success: false, error: MSG_DESTINO_NAO_CADASTRADO }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }

  let principal: { sent: boolean; reason?: string }
  try {
    principal = await enviarComLog(templateName, recipientEmail, () =>
      sendTemplateEmail(templateName, recipientEmail, { templateData, idempotencyKey })
    )
  } catch (error) {
    console.error('Falha ao enviar e-mail de compras', {
      templateName,
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Falha ao enviar e-mail' }, 500)
  }

  // Cópia interna best-effort: falhas não afetam o envio principal.
  if (recipientEmail.toLowerCase() !== EMAIL_COPIA_COMPRAS) {
    try {
      await enviarComLog(templateName, EMAIL_COPIA_COMPRAS, () =>
        sendTemplateEmail(templateName, EMAIL_COPIA_COMPRAS, {
          templateData: {
            ...templateData,
            copiaInterna: true,
            destinatarioOriginal: recipientEmail,
          },
          idempotencyKey: `${idempotencyKey}-copia`,
        })
      )
    } catch (error) {
      console.error('Falha ao enviar cópia para compras', {
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return json({ success: principal.sent, reason: principal.reason })
})

export default __slot.dispatch;
