import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { obterLinkComprovante } from './comprovantesPagamento.server';
const assinar = vi.fn();
const clienteId = 'cliente-1'; const contratoId = 'contrato-1'; const faturamentoId = 'fat-1';
const path = `${clienteId}/${contratoId}/${faturamentoId}/recibo.pdf`;
const anexo = { nome: 'recibo.pdf', path, tipo: 'application/pdf', tamanho: 100 };
const admin = { storage: { from: () => ({ createSignedUrl: assinar }) } } as unknown as SupabaseClient;
function banco(permitido = true) {
  const single = vi.fn(async () => permitido ? ({ error: null, data: { contratos: [{ id: contratoId, faturamentos: [{ id: faturamentoId, comprovantesPagamento: [anexo] }] }] } }) : ({ error: 'RLS', data: null }));
  const eq = vi.fn(() => ({ single }));
  return { db: { from: () => ({ select: () => ({ eq }) }) } as unknown as SupabaseClient, eq };
}
beforeEach(() => { vi.clearAllMocks(); assinar.mockResolvedValue({ error: null, data: { signedUrl: 'https://example.test/recibo' } }); });
describe('Escopo de consulta do comprovante', () => {
  it('não assina link quando a leitura do cliente é bloqueada', async () => {
    await expect(obterLinkComprovante(banco(false).db, admin, { clienteId, contratoId, faturamentoId, path })).rejects.toThrow('Cliente não disponível');
    expect(assinar).not.toHaveBeenCalled();
  });
  it('não permite assinar um caminho que não pertence ao faturamento', async () => {
    await expect(obterLinkComprovante(banco().db, admin, { clienteId, contratoId, faturamentoId, path: 'outro/arquivo.pdf' })).rejects.toThrow('não encontrado');
    expect(assinar).not.toHaveBeenCalled();
  });
  it('assina apenas o comprovante salvo, com expiração curta e nome para download', async () => {
    const { db, eq } = banco();
    await expect(obterLinkComprovante(db, admin, { clienteId, contratoId, faturamentoId, path })).resolves.toEqual({ url: 'https://example.test/recibo' });
    expect(eq).toHaveBeenCalledWith('id', clienteId);
    expect(assinar).toHaveBeenCalledWith(path, 60, { download: 'recibo.pdf' });
  });
});
