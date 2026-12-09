// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CampoComprovantesPagamento } from './ComprovantesPagamento';
const erro = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: erro } }));
vi.mock('@/lib/pagamentoFaturamento.functions', () => ({ linkComprovantePagamento: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('Seleção dos comprovantes', () => {
  it('permite escolher três arquivos e remover um antes de confirmar', async () => {
    const onChange = vi.fn();
    const arquivos = ['a.pdf', 'b.xlsx', 'c.docx'].map(nome => new File(['conteúdo'], nome));
    const { rerender } = render(<CampoComprovantesPagamento arquivos={[]} onChange={onChange} />);
    await userEvent.upload(screen.getByLabelText('Comprovantes de pagamento'), arquivos);
    expect(onChange).toHaveBeenCalledWith(arquivos);
    rerender(<CampoComprovantesPagamento arquivos={arquivos} onChange={onChange} />);
    expect(screen.getByLabelText('Comprovantes de pagamento').hasAttribute('disabled')).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Remover comprovante b.xlsx' }));
    expect(onChange).toHaveBeenLastCalledWith([arquivos[0], arquivos[2]]);
  });
  it('recusa arquivos com 200 KB sem modificar a seleção', async () => {
    const onChange = vi.fn(); render(<CampoComprovantesPagamento arquivos={[]} onChange={onChange} />);
    await userEvent.upload(screen.getByLabelText('Comprovantes de pagamento'), new File([new Uint8Array(200 * 1024)], 'grande.pdf'));
    expect(onChange).not.toHaveBeenCalled(); expect(erro).toHaveBeenCalledWith(expect.stringContaining('menor que 200 KB'));
  });
  it('recusa uma seleção de quatro arquivos', async () => {
    const onChange = vi.fn(); render(<CampoComprovantesPagamento arquivos={[]} onChange={onChange} />);
    await userEvent.upload(screen.getByLabelText('Comprovantes de pagamento'), ['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf'].map(nome => new File(['pdf'], nome)));
    expect(onChange).not.toHaveBeenCalled(); expect(erro).toHaveBeenCalledWith(expect.stringContaining('máximo 3'));
  });
});
