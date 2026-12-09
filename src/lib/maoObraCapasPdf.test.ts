import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { adicionarCapasFechamento, disporCamposCapa } from './maoObraCapasPdf';
import capa from '@/assets/fechamento-capa.jpg.asset.json';
import contracapa from '@/assets/fechamento-contracapa.jpg.asset.json';

const jpg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDw6iiivuTmP//Z', 'base64');
const dados = { cliente: 'DIVISÃO DE ELITE DA GUARDA MUNICIPAL - FORÇA MUNICIPAL', contrato: 'GM/IG/FM 021/2026', periodo: '01/11/2026 a 30/11/2026' };
/** Largura proporcional ao corpo, suficiente para exercitar a quebra de linhas. */
const medir = (texto: string, corpo: number) => texto.length * corpo * 0.5;
afterEach(() => vi.unstubAllGlobals());

describe('Capa e contracapa do fechamento', () => {
  it('envolve todas as páginas originais, na mesma ordem, com as duas artes', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(jpg));
    vi.stubGlobal('fetch', fetchMock);
    const original = await PDFDocument.create();
    original.addPage([842, 595]).drawText('Primeira pagina do fechamento');
    original.addPage([500, 300]).drawText('Segunda pagina do fechamento');
    const resultado = await adicionarCapasFechamento(new Blob([await original.save() as BlobPart]), dados);
    const pdf = await PDFDocument.load(await resultado.arrayBuffer());
    expect(resultado.type).toBe('application/pdf');
    expect(pdf.getPageCount()).toBe(4);
    expect(pdf.getPages().map(p => p.getSize())).toEqual([
      { width: 842, height: 595 }, { width: 842, height: 595 },
      { width: 500, height: 300 }, { width: 842, height: 595 },
    ]);
    expect(fetchMock.mock.calls.map(c => c[0])).toEqual([capa.url, contracapa.url]);
  });
  it('não entrega um relatório sem capas quando uma arte não carrega', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    await expect(adicionarCapasFechamento(new Blob(), dados)).rejects.toThrow('Não foi possível carregar a capa ou a contracapa');
  });
});

describe('Valores impressos na capa', () => {
  it('mantém o período do mês em uma linha e o nome do cliente em duas', () => {
    const r = disporCamposCapa(dados, medir);
    expect(r.periodo.linhas).toEqual(['01/11/2026 a 30/11/2026']);
    expect(r.contrato.linhas).toEqual(['GM/IG/FM 021/2026']);
    expect(r.cliente.linhas).toHaveLength(2);
    expect(r.cliente.linhas.join(' ')).toBe(dados.cliente);
  });
  it('corta com reticências o valor que não cabe no espaço', () => {
    const r = disporCamposCapa({ cliente: '', contrato: '', periodo: 'PALAVRA '.repeat(60) }, medir);
    expect(r.periodo.linhas).toHaveLength(1);
    expect(r.periodo.linhas[0].endsWith('...')).toBe(true);
  });
  it('não imprime nada quando o campo está vazio', () => {
    const r = disporCamposCapa({ cliente: '', contrato: '', periodo: '   ' }, medir);
    expect(r.cliente.linhas).toEqual([]);
    expect(r.periodo.linhas).toEqual([]);
  });
});
