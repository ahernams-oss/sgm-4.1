import { createFileRoute } from '@tanstack/react-router';

// Abre o relatório de férias enviado ao RH. O endereço do e-mail não é uma
// assinatura de arquivo: a cada abertura o registro é conferido no servidor, e
// desativá-lo corta o acesso na hora.

const BUCKET = 'relatorios-ferias';

const TIPOS: Record<string, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function respostaTexto(texto: string, status: number) {
  return new Response(texto, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function handle({ params }: { request: Request; params: { token: string } }) {
  const token = String(params.token || '');
  if (!/^[0-9a-f]{16,64}$/i.test(token)) return respostaTexto('Link inválido.', 404);

  const { linkAindaValido } = await import('@/lib/relatorioFeriasLink');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');

  const { data: link } = await supabaseAdmin
    .from('relatorios_ferias_links')
    .select('arquivo_path, expira_em, ativo, aberturas')
    .eq('token', token)
    .maybeSingle();

  if (!linkAindaValido(link ?? null)) return respostaTexto('Este link não está mais disponível.', 410);

  const { data: arquivo, error } = await supabaseAdmin.storage.from(BUCKET).download(link!.arquivo_path);
  if (error || !arquivo) return respostaTexto('Arquivo não disponível.', 404);

  void supabaseAdmin
    .from('relatorios_ferias_links')
    .update({ aberturas: (link!.aberturas ?? 0) + 1 })
    .eq('token', token);

  const nome = link!.arquivo_path.split('/').pop() || 'relatorio';
  const tipo = TIPOS[(nome.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
  return new Response(arquivo, {
    headers: {
      'Content-Type': tipo,
      'Content-Disposition': `inline; filename="${nome}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export const Route = createFileRoute('/api/public/relatorio-ferias/$token')({
  server: {
    handlers: {
      GET: handle,
      HEAD: handle,
    },
  },
});
