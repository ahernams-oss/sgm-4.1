import type { SupabaseClient } from '@supabase/supabase-js';
import { comprovanteNovoSchema, comprovantesSalvos, tipoComprovante, validarArquivosComprovantes, type ComprovanteNovo } from './comprovantesPagamento';
import { arquivoEmBase64 } from './edge/fns/_shared/arquivo-base64.ts';
export const BUCKET_COMPROVANTES = 'faturamento-comprovantes';
export async function validarConteudoComprovante(entrada: ComprovanteNovo) {
  const arquivo = comprovanteNovoSchema.parse(entrada);
  const bin = atob(arquivo.base64);
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  validarArquivosComprovantes([{ name: arquivo.nome, size: bytes.length }]);
  const ext = arquivo.nome.split('.').pop()?.toLowerCase();
  const inicia = (...prefixo: number[]) => prefixo.every((n, i) => bytes[i] === n);
  let valido = false;
  switch (ext) {
    case 'pdf': valido = bin.startsWith('%PDF-'); break;
    case 'png': valido = inicia(137, 80, 78, 71, 13, 10, 26, 10); break;
    case 'jpg': case 'jpeg': valido = inicia(255, 216, 255); break;
    case 'gif': valido = bin.startsWith('GIF87a') || bin.startsWith('GIF89a'); break;
    case 'webp': valido = bin.startsWith('RIFF') && bin.slice(8, 12) === 'WEBP'; break;
    case 'bmp': valido = bin.startsWith('BM'); break;
    case 'tif': case 'tiff': valido = inicia(73, 73, 42, 0) || inicia(77, 77, 0, 42); break;
    case 'xls': case 'doc': valido = inicia(208, 207, 17, 224, 161, 177, 26, 225); break;
    case 'xlsx': case 'docx': {
      if (inicia(80, 75, 3, 4)) {
        const { default: JSZip } = await import('jszip');
        try {
          const zip = await JSZip.loadAsync(bytes);
          valido = !!zip.file('[Content_Types].xml') && !!zip.file(ext === 'xlsx' ? 'xl/workbook.xml' : 'word/document.xml') && !Object.keys(zip.files).some(nome => /vbaProject\.bin$/i.test(nome));
        } catch { valido = false; }
      }
      break;
    }
  }
  if (!valido) throw new Error(`${arquivo.nome}: o conteúdo não corresponde ao formato informado.`);
  return { bytes, tipo: tipoComprovante(arquivo.nome), nome: arquivo.nome };
}
/** Validate everything before uploading; roll back newly stored files if invoice persistence fails. */
export async function comNovosComprovantes<T>(db: SupabaseClient, prefixo: string, anteriores: unknown, novos: ComprovanteNovo[], salvar: (anexos: ReturnType<typeof comprovantesSalvos>) => Promise<T>) {
  const existentes = comprovantesSalvos(anteriores);
  validarArquivosComprovantes(novos.map(a => ({ name: a.nome, size: atob(a.base64).length })), existentes.length);
  const preparados = await Promise.all(novos.map(validarConteudoComprovante));
  const paths: string[] = [];
  try {
    const anexos = [...existentes];
    for (const arquivo of preparados) {
      const ext = arquivo.nome.split('.').pop()?.toLowerCase();
      const path = `${prefixo}/${crypto.randomUUID()}.${ext}`;
      const { error } = await db.storage.from(BUCKET_COMPROVANTES).upload(path, arquivo.bytes, { contentType: arquivo.tipo, upsert: false });
      if (error) throw new Error('Não foi possível guardar o comprovante. O pagamento não foi registrado.');
      paths.push(path);
      anexos.push({ nome: arquivo.nome, path, tamanho: arquivo.bytes.length, tipo: arquivo.tipo });
    }
    return await salvar(anexos);
  } catch (error) {
    if (paths.length) {
      const { error: cleanupError } = await db.storage.from(BUCKET_COMPROVANTES).remove(paths);
      if (cleanupError) console.error('Falha na limpeza de comprovantes não vinculados.');
    }
    throw error;
  }
}

/** Caller authorization is checked by the server function; read with the caller's RLS client before downloading. */
export async function obterLinkComprovante(db: SupabaseClient, admin: SupabaseClient, data: { clienteId: string; contratoId: string; faturamentoId: string; path: string }) {
  const { data: cliente, error } = await db.from('clientes').select('contratos').eq('id', data.clienteId).single();
  if (error || !cliente || !Array.isArray(cliente.contratos)) throw new Error('Cliente não disponível.');
  const contrato = cliente.contratos.find((ct: unknown) => ct && typeof ct === 'object' && !Array.isArray(ct) && 'id' in ct && ct.id === data.contratoId);
  const faturamento = contrato && typeof contrato === 'object' && !Array.isArray(contrato) && Array.isArray(contrato.faturamentos) ? contrato.faturamentos.find((f: unknown) => f && typeof f === 'object' && !Array.isArray(f) && 'id' in f && f.id === data.faturamentoId) : null;
  const anexo = comprovantesSalvos(faturamento && typeof faturamento === 'object' && !Array.isArray(faturamento) ? faturamento.comprovantesPagamento : []).find(a => a.path === data.path);
  if (!anexo || !anexo.path.startsWith(`${data.clienteId}/${data.contratoId}/${data.faturamentoId}/`)) throw new Error('Comprovante não encontrado.');
  const arquivo = await arquivoEmBase64(admin, BUCKET_COMPROVANTES, anexo.path);
  if (!arquivo) throw new Error('Não foi possível baixar o comprovante.');
  return { base64: arquivo.base64, nome: anexo.nome };
}
