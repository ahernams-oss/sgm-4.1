import { createFileRoute } from '@tanstack/react-router';

// Ponte que mantém as chamadas antigas (supabase.functions.invoke) funcionando:
// cada função de servidor do SGM foi portada para src/lib/edge/fns e é executada aqui.

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, PATCH, DELETE',
};

// Quem pode chamar cada função (público, chave publishable, pg_cron ou usuário logado)
// está em src/lib/edge/auth.ts.

async function handle({ request, params }: { request: Request; params: { name: string } }) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  // O portal só usa POST; outros métodos não chegam ao cadastro/login.
  if (params.name === 'portal-api' && request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método não permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { edgeFunctions } = await import('@/lib/edge/registry');
  const loader = edgeFunctions[params.name];
  if (!loader) {
    return new Response(JSON.stringify({ error: `Função ${params.name} não encontrada` }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { autorizar } = await import('@/lib/edge/auth');
  const acesso = await autorizar(request, params.name);
  if (!acesso.ok) {
    return new Response(JSON.stringify({ error: acesso.error }), {
      status: acesso.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    // No servidor Node (srvx), request.json() lê a conexão sem marcar bodyUsed, e quem relê o corpo
    // depois (exigirAcesso, clone()) recebe vazio: "Dados da solicitação inválidos". As funções
    // recebem uma Request nativa com o corpo já carregado, como no Cloudflare.
    const semCorpo = request.method === 'GET' || request.method === 'HEAD';
    const req = new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: semCorpo ? undefined : await request.arrayBuffer(),
      signal: request.signal,
    });
    const mod = await loader();
    const resposta = await mod.default(req);
    const headers = new Headers(resposta.headers);
    for (const [k, v] of Object.entries(corsHeaders)) if (!headers.has(k)) headers.set(k, v);
    return new Response(resposta.body, { status: resposta.status, headers });
  } catch (error) {
    console.error(`[edge:${params.name}]`, error);
    const message = error instanceof Error ? error.message : 'Erro interno';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

export const Route = createFileRoute('/api/public/edge/$name')({
  server: {
    handlers: {
      GET: handle,
      POST: handle,
      PUT: handle,
      PATCH: handle,
      DELETE: handle,
      OPTIONS: handle,
    },
  },
});
