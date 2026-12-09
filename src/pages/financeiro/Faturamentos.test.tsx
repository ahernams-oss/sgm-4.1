// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Faturamentos from './Faturamentos';

const mocks = vi.hoisted(() => ({ registrar: vi.fn(), tem: vi.fn(), sucesso: vi.fn(), erro: vi.fn(), pago: false }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => mocks.registrar }));
vi.mock('@/lib/pagamentoFaturamento.functions', () => ({ registrarPagamentoFaturamento: vi.fn(), linkComprovantePagamento: vi.fn() }));
vi.mock('@/hooks/usePermissao', () => ({ usePermissao: () => ({ tem: mocks.tem }) }));
vi.mock('@/lib/router-compat', () => ({ useNavigate: () => vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: mocks.sucesso, error: mocks.erro } }));
vi.mock('@/components/RelatorioSaldosContratoDialog', () => ({ default: () => null }));
vi.mock('@/components/financeiro/TomadorSelect', () => ({ default: () => null }));
vi.mock('@/contexts/ClientesContext', () => ({ useClientes: () => ({ clientes: [{
  id: 'cliente-1', nome: 'Cliente Teste', tipo: 'Cliente', contratos: [{ id: 'contrato-1', numero: '10/2026', faturamentos: [{
    id: 'fat-1', numeroNf: '694', numeroMedicao: 'Outubro/2026', periodoInicio: '2026-10-01', periodoFim: '2026-10-31',
    valorBruto: '43.166,66', valorLiquido: '37.311,50', pago: mocks.pago, dataPagamento: mocks.pago ? '2026-12-09' : '', descricao: 'Descrição preservada',
  }] }],
}] }) }));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.pago = false; mocks.tem.mockImplementation((key: string) => key === 'clientes.editar'); mocks.registrar.mockResolvedValue({ ok: true }); });
function abrir() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidar = vi.spyOn(qc, 'invalidateQueries');
  render(<QueryClientProvider client={qc}><Faturamentos /></QueryClientProvider>);
  return invalidar;
}
describe('Pagamento direto na lista de faturamentos', () => {
  it('exige data e senha, envia somente o faturamento escolhido e atualiza a lista após sucesso', async () => {
    const invalidar = abrir();
    await userEvent.click(screen.getByRole('button', { name: 'Pago', exact: true }));
    const confirmar = screen.getByRole('button', { name: 'Confirmar pagamento' });
    expect(confirmar.hasAttribute('disabled')).toBe(true);
    await userEvent.type(screen.getByLabelText('Confirme sua senha *'), 'senha-teste');
    expect(confirmar.hasAttribute('disabled')).toBe(true);
    await userEvent.type(screen.getByLabelText('Data do crédito em conta *'), '2026-12-09');
    await userEvent.click(confirmar);
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledTimes(1));
    expect(mocks.registrar).toHaveBeenCalledWith({ data: expect.objectContaining({ clienteId: 'cliente-1', contratoId: 'contrato-1', senha: 'senha-teste', faturamento: expect.objectContaining({ id: 'fat-1', numeroNf: '694', descricao: 'Descrição preservada', valorBruto: '43.166,66', pago: true, dataPagamento: '2026-12-09' }) }) });
    await waitFor(() => expect(invalidar).toHaveBeenCalledWith({ queryKey: ['clientes'] }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('envia comprovante selecionado junto com a confirmação do pagamento', async () => {
    abrir();
    await userEvent.click(screen.getByRole('button', { name: 'Pago', exact: true }));
    await userEvent.upload(screen.getByLabelText('Comprovantes de pagamento'), new File(['%PDF-1.4\ncomprovante'], 'recibo.pdf', { type: 'application/pdf' }));
    await userEvent.type(screen.getByLabelText('Data do crédito em conta *'), '2026-12-09');
    await userEvent.type(screen.getByLabelText('Confirme sua senha *'), 'senha-teste');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }));
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledTimes(1));
    expect(mocks.registrar).toHaveBeenCalledWith({ data: expect.objectContaining({ novosComprovantes: [{ nome: 'recibo.pdf', base64: btoa('%PDF-1.4\ncomprovante') }] }) });
  });
  it('não oferece o comando sem permissão de editar clientes', () => {
    mocks.tem.mockReturnValue(false); abrir();
    expect(screen.queryByRole('button', { name: 'Pago', exact: true })).toBeNull();
  });
  it('não oferece novo pagamento para faturamento já pago e mostra a data do crédito', () => {
    mocks.pago = true; abrir();
    expect(screen.queryByRole('button', { name: 'Pago', exact: true })).toBeNull();
    expect(screen.getByText('Crédito: 09/12/2026')).toBeTruthy();
  });
  it('mantém a confirmação aberta e não atualiza a lista quando a senha é rejeitada', async () => {
    mocks.registrar.mockRejectedValue(new Error('Senha incorreta. O pagamento não foi registrado.'));
    const invalidar = abrir();
    await userEvent.click(screen.getByRole('button', { name: 'Pago', exact: true }));
    await userEvent.type(screen.getByLabelText('Data do crédito em conta *'), '2026-12-09');
    await userEvent.type(screen.getByLabelText('Confirme sua senha *'), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }));
    await waitFor(() => expect(mocks.erro).toHaveBeenCalledWith('Senha incorreta. O pagamento não foi registrado.'));
    expect(invalidar).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(mocks.sucesso).not.toHaveBeenCalled();
  });
});
