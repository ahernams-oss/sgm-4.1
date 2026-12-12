import { createDenoSlot } from "@/lib/edge/deno-shim";
import { invocarFuncao } from "@/lib/edge/invocar";
const __slot = createDenoSlot();
const serve = __slot.serve;
const Deno = __slot.Deno;
import { exigirAcesso, podeModulo } from "@/lib/edge/permissao";

import { createClient } from "@supabase/supabase-js";
import { loteCampanhaWhatsApp } from "@/lib/whatsappCampanha";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function calcularProximoEnvio(modo: string, recorrencia: string | null, dias: number[], hora: string | null): string | null {
  if (modo !== 'recorrente' || !hora) return null;
  const [h, m] = hora.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  const now = new Date();
  for (let i = 1; i <= 14; i++) {
    const cand = new Date(now);
    cand.setDate(now.getDate() + i);
    cand.setHours(h, m, 0, 0);
    if (recorrencia === 'diaria') return cand.toISOString();
    if (recorrencia === 'semanal' && dias.includes(cand.getDay())) return cand.toISOString();
  }
  return null;
}

async function enviarParaCampanha(supabase: any, campanha: any) {
  const { data: funcionarios, error: erroFuncionarios } = await supabase
    .from('funcionarios')
    .select('id,nome,telefone_whatsapp,status')
    .neq('status', 'Inativo')
    .order('id');
  if (erroFuncionarios) throw erroFuncionarios;

  const destinatarios = (funcionarios || []).filter((f: any) => {
    const t = (f.telefone_whatsapp || '').replace(/\D/g, '');
    return t.length >= 10;
  });
  const lote = loteCampanhaWhatsApp(destinatarios.length, Number(campanha.proximo_destinatario) || 0);
  let sucesso = lote.inicio === 0 ? 0 : Number(campanha.total_sucesso) || 0;
  let erro = lote.inicio === 0 ? 0 : Number(campanha.total_erro) || 0;

  for (const f of destinatarios.slice(lote.inicio, lote.fim)) {
    try {
      const { data: json, error: waErr } = await invocarFuncao('send-whatsapp', {
        body: { telefone: f.telefone_whatsapp, mensagem: campanha.mensagem },
      });
      const ok = !waErr && !!json?.success;
      await supabase.from('whatsapp_envios').insert({
        campanha_id: campanha.id, funcionario_id: f.id, funcionario_nome: f.nome,
        telefone: f.telefone_whatsapp, sucesso: ok, erro: ok ? null : (waErr?.message || json?.error || 'Erro desconhecido'),
      });
      if (ok) sucesso++; else erro++;
    } catch (e: any) {
      erro++;
      await supabase.from('whatsapp_envios').insert({
        campanha_id: campanha.id, funcionario_id: f.id, funcionario_nome: f.nome,
        telefone: f.telefone_whatsapp, sucesso: false, erro: String(e?.message || e),
      });
    }
  }

  const agora = new Date().toISOString();
  const proximo = lote.pendente
    ? agora
    : calcularProximoEnvio(campanha.modo, campanha.recorrencia, campanha.dias_semana || [], campanha.hora_envio);
  const { error: erroAtualizacao } = await supabase.from('whatsapp_campanhas').update({
    ultimo_envio_em: lote.pendente ? campanha.ultimo_envio_em : agora,
    total_destinatarios: destinatarios.length,
    total_sucesso: sucesso,
    total_erro: erro,
    proximo_destinatario: lote.pendente ? lote.fim : 0,
    proximo_envio: proximo,
    ativo: lote.pendente ? true : campanha.modo === 'recorrente' ? campanha.ativo : false,
  }).eq('id', campanha.id);
  if (erroAtualizacao) throw erroAtualizacao;

  return {
    destinatarios: destinatarios.length,
    sucesso,
    erro,
    processados: lote.processados,
    pendente: lote.pendente,
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  const acesso = await exigirAcesso(req, (c) => podeModulo(c, "comunicacao_whatsapp"));
  if (!acesso.ok) return acesso.resposta;

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const body = await req.json().catch(() => ({}));
    const campanhaId: string | undefined = body.campanha_id;

    if (campanhaId) {
      const { data: c, error } = await supabase.from('whatsapp_campanhas').select('*').eq('id', campanhaId).single();
      if (error || !c) throw new Error('Campanha não encontrada');
      const r = await enviarParaCampanha(supabase, c);
      return new Response(JSON.stringify({ success: true, ...r }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // O agendador executa uma pequena parte; proximo_envio=agora mantém a continuação devida.
    const nowIso = new Date().toISOString();
    const { data: pendentes } = await supabase
      .from('whatsapp_campanhas')
      .select('*')
      .eq('ativo', true)
      .not('proximo_envio', 'is', null)
      .lte('proximo_envio', nowIso);

    const results: any[] = [];
    for (const c of pendentes || []) {
      const r = await enviarParaCampanha(supabase, c);
      results.push({ id: c.id, ...r });
    }
    return new Response(JSON.stringify({ success: true, processadas: results.length, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ success: false, error: String(e?.message || e) }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

export default __slot.dispatch;
