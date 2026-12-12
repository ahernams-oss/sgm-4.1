import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { obterLinkComprovante } from './comprovantesPagamento.server';
const baixar = vi.fn();
const clienteId = 'cliente-1'; const contratoId = 'contrato-1'; const faturamentoId = 'fat-1';
const path = `${clienteId}/${contratoId}/${faturamentoId}/recibo.pdf`;
const anexo = { nome: 'recibo.pdf', path, tipo: 'application/pdf', tamanho: 100 };
const admin = { storage: { from: () => ({ download: baixar }) } } as unknown as SupabaseClient;
function banco(permitido = true) {
  const single = vi.fn(async () => permitido ? ({ error: null, data: { contratos: [{ id: contratoId, faturamentos: [{ id: faturamentoId, comprovantesPagamento: [anexo] }] }] } }) : ({ error: 'RLS', data: null }));
  const eq = vi.fn(() => ({ single }));
  return { db: { from: () => ({ select: () => ({ eq }) }) } as unknown as SupabaseClient, eq };
}
beforeEach(() => { vi.clearAllMocks(); baixar.mockResolvedValue({ error: null, data: new Blob(['%PDF-1 teste'], { type: 'application/pdf' }) }); });
describe('Escopo de consulta do comprovante', () => {
  it('não baixa nada quando a leitura do cliente é bloqueada', async () => {
    await expect(obterLinkComprovante(banco(false).db, admin, { clienteId, contratoId, faturamentoId, path })).rejects.toThrow('Cliente não disponível');
    expect(baixar).not.toHaveBeenCalled();
  });
  it('não permite baixar um caminho que não pertence ao faturamento', async () => {
    await expect(obterLinkComprovante(banco().db, admin, { clienteId, contratoId, faturamentoId, path: 'outro/arquivo.pdf' })).rejects.toThrow('não encontrado');
    expect(baixar).not.toHaveBeenCalled();
  });
  it('baixa apenas o comprovante salvo e devolve a cópia, sem link', async () => {
    const { db, eq } = banco();
    await expect(obterLinkComprovante(db, admin, { clienteId, contratoId, faturamentoId, path })).resolves.toEqual({ base64: btoa('%PDF-1 teste'), nome: 'recibo.pdf' });
    expect(eq).toHaveBeenCalledWith('id', clienteId);
    expect(baixar).toHaveBeenCalledWith(path);
  });
  it('falha de leitura do arquivo não devolve comprovante', async () => {
    baixar.mockResolvedValue({ error: { message: 'sem acesso' }, data: null });
    await expect(obterLinkComprovante(banco().db, admin, { clienteId, contratoId, faturamentoId, path })).rejects.toThrow('Não foi possível baixar o comprovante');
  });
});
