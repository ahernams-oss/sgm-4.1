import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LIMITE_COMPROVANTE, validarArquivosComprovantes } from './comprovantesPagamento';
import { comNovosComprovantes, validarConteudoComprovante } from './comprovantesPagamento.server';
const pdf = { nome: 'comprovante.pdf', base64: btoa('%PDF-1.4\ncomprovante\n%%EOF') };
describe('Regras dos comprovantes', () => {
  it('aceita até três arquivos e rejeita um quarto, incluindo os já salvos', () => {
    const arquivo = { name: 'comprovante.pdf', size: 100 };
    expect(() => validarArquivosComprovantes([arquivo, arquivo, arquivo])).not.toThrow();
    expect(() => validarArquivosComprovantes([arquivo, arquivo, arquivo, arquivo])).toThrow('máximo 3');
    expect(() => validarArquivosComprovantes([arquivo], 3)).toThrow('máximo 3');
  });
  it('exige tamanho estritamente menor que 200 KB e rejeita arquivo vazio', async () => {
    expect(() => validarArquivosComprovantes([{ name: 'a.pdf', size: LIMITE_COMPROVANTE - 1 }])).not.toThrow();
    expect(() => validarArquivosComprovantes([{ name: 'a.pdf', size: LIMITE_COMPROVANTE }])).toThrow('menor que 200 KB');
    expect(() => validarArquivosComprovantes([{ name: 'a.pdf', size: 0 }])).toThrow();
    await expect(validarConteudoComprovante({ nome: 'a.pdf', base64: btoa('%PDF-' + 'a'.repeat(LIMITE_COMPROVANTE - 5)) })).rejects.toThrow('menor que 200 KB');
  });
  it('aceita extensões PDF, Excel, Word e imagens, mas não executáveis ou SVG', () => {
    for (const ext of ['pdf', 'xls', 'xlsx', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tiff']) expect(() => validarArquivosComprovantes([{ name: `a.${ext}`, size: 100 }])).not.toThrow();
    for (const ext of ['exe', 'svg', 'html', 'zip']) expect(() => validarArquivosComprovantes([{ name: `a.${ext}`, size: 100 }])).toThrow('Use PDF');
  });
  it('verifica conteúdo no servidor, não apenas nome ou MIME', async () => {
    await expect(validarConteudoComprovante(pdf)).resolves.toMatchObject({ tipo: 'application/pdf' });
    await expect(validarConteudoComprovante({ nome: 'falso.pdf', base64: btoa('<script>alert(1)</script>') })).rejects.toThrow('conteúdo não corresponde');
    await expect(validarConteudoComprovante({ nome: 'a.pdf', base64: '%%%=' })).rejects.toThrow();
    await expect(validarConteudoComprovante({ nome: 'a.png', base64: btoa(String.fromCharCode(137, 80, 78, 71, 13, 10, 26, 10)) })).resolves.toMatchObject({ tipo: 'image/png' });
  });
  it('verifica o formato interno de Word e Excel modernos', async () => {
    const { default: JSZip } = await import('jszip');
    for (const [ext, entrada] of [['xlsx', 'xl/workbook.xml'], ['docx', 'word/document.xml']]) {
      const zip = new JSZip(); zip.file('[Content_Types].xml', '<Types/>'); zip.file(entrada!, '<root/>');
      await expect(validarConteudoComprovante({ nome: `a.${ext}`, base64: await zip.generateAsync({ type: 'base64' }) })).resolves.toMatchObject({ nome: `a.${ext}` });
    }
    const zip = new JSZip(); zip.file('arquivo.txt', 'texto');
    await expect(validarConteudoComprovante({ nome: 'a.xlsx', base64: await zip.generateAsync({ type: 'base64' }) })).rejects.toThrow('conteúdo não corresponde');
  });
});
function banco() {
  const upload = vi.fn(async () => ({ error: null })); const remove = vi.fn(async () => ({ error: null }));
  const from = vi.fn(() => ({ upload, remove }));
  return { db: { storage: { from } } as unknown as SupabaseClient, upload, remove, from };
}
describe('Gravação privada de comprovantes', () => {
  it('preserva anexos anteriores e só persiste metadados, nunca base64', async () => {
    const { db, upload, from } = banco();
    const anterior = { nome: 'antigo.pdf', path: 'c/ct/f/antigo.pdf', tipo: 'application/pdf', tamanho: 20 };
    const salvar = vi.fn(async anexos => anexos);
    const anexos = await comNovosComprovantes(db, 'c/ct/f', [anterior], [pdf], salvar);
    expect(from).toHaveBeenCalledWith('faturamento-comprovantes'); expect(upload).toHaveBeenCalledTimes(1);
    expect(anexos[0]).toEqual(anterior); expect(anexos[1]).toMatchObject({ nome: pdf.nome, tipo: 'application/pdf' });
    expect(anexos[1]).not.toHaveProperty('base64'); expect(anexos[1]?.path).toMatch(/^c\/ct\/f\/.+\.pdf$/);
  });
  it('não envia nenhum arquivo nem salva pagamento se a validação falhar', async () => {
    const { db, upload } = banco(); const salvar = vi.fn();
    await expect(comNovosComprovantes(db, 'c/ct/f', [], [pdf, { nome: 'falso.pdf', base64: btoa('não é pdf') }], salvar)).rejects.toThrow();
    expect(upload).not.toHaveBeenCalled(); expect(salvar).not.toHaveBeenCalled();
  });
  it('limpa novos anexos se a gravação do pagamento falhar', async () => {
    const { db, remove } = banco();
    await expect(comNovosComprovantes(db, 'c/ct/f', [], [pdf], async () => { throw new Error('concorrência'); })).rejects.toThrow('concorrência');
    expect(remove).toHaveBeenCalledWith([expect.stringMatching(/^c\/ct\/f\/.+\.pdf$/)]);
  });
  it('limpa arquivos enviados se um upload posterior falhar', async () => {
    const { db, upload, remove } = banco(); const salvar = vi.fn();
    upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: 'falha' } as never);
    await expect(comNovosComprovantes(db, 'c/ct/f', [], [pdf, pdf], salvar)).rejects.toThrow('pagamento não foi registrado');
    expect(remove).toHaveBeenCalledTimes(1); expect(salvar).not.toHaveBeenCalled();
  });
});
