// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MaoObraMedicoesView, type DadosMaoObra } from './MaoObraMedicoes';
import { resumirMaoObra, type ConfigMaoObra, type MedicaoMaoObra } from '@/lib/maoObra';

afterEach(cleanup);

const config: ConfigMaoObra = { modalidade: 'horas', baseHoras: 'mensal', mes: 6, ano: 2026, bdi: 0, parcela: 0, postos: [] };
const medicao: MedicaoMaoObra = { id: 'm1', competencia: '2026-06-01', situacao: 'aprovada', revisao: 0, apontamentos: [], resumo: resumirMaoObra(config, []) };
const dados: DadosMaoObra = { bloco: { id: 'b1', revisao: 0, configuracao: config }, medicao, medicoes: [], historico: [], versoes: [] };

const osDaPagina = (pagina: number, quantidade: number) =>
  Array.from({ length: quantidade }, (_, i) => ({
    id: `os-${pagina}-${i}`,
    descricao: `O.S. ${pagina * 100 + i} — Local A`,
    numero: pagina * 100 + i,
    local: 'Local A',
    valor: 100,
  }));

const pesquisarOs = vi.fn(async (pagina: number) =>
  pagina === 0 ? osDaPagina(0, 20) : pagina === 1 ? osDaPagina(1, 5) : []);

const pesquisar = vi.fn(async (tipo: string, _busca: string, _tabela: string, _mes: number, _ano: number, pagina: number) =>
  tipo === 'os' ? pesquisarOs(pagina) : []);

async function abrirFechamento() {
  render(<MaoObraMedicoesView clienteNome="Cliente Teste" contratoNumero="10/2026" inicio="2026-01-01" fim="2026-12-31"
    competencia="2026-06-01" setCompetencia={() => {}} dados={dados}
    permissoes={{ 'mao_obra.visualizar': true, 'mao_obra.fechar': true }}
    locais={[{ id: 'l1', descricao: 'Local A' }]} ocupado={false} executar={async () => {}}
    pesquisar={pesquisar as never} />);
  await userEvent.click(screen.getByRole('tab', { name: 'Fechamento e versões' }));
  await userEvent.click(screen.getByRole('button', { name: 'Pesquisar O.S. faturadas' }));
  await screen.findByText('O.S. 0 — Local A — R$ 100,00');
}

describe('Selecionar todas as O.S. do fechamento', () => {
  it('seleciona de uma vez as O.S. de todas as páginas da pesquisa', async () => {
    pesquisarOs.mockClear();
    await abrirFechamento();
    await userEvent.click(screen.getByRole('button', { name: 'Selecionar todas as O.S. da pesquisa' }));
    expect(await screen.findByText('25 O.S. selecionadas — R$ 2.500,00')).toBeTruthy();
    expect(pesquisarOs.mock.calls.map(c => c[0])).toEqual([0, 0, 1]);
  });

  it('limpa a seleção com um clique', async () => {
    await abrirFechamento();
    await userEvent.click(screen.getByRole('button', { name: 'Selecionar todas as O.S. da pesquisa' }));
    await screen.findByText('25 O.S. selecionadas — R$ 2.500,00');
    await userEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }));
    expect(await screen.findByText('0 O.S. selecionadas — R$ 0,00')).toBeTruthy();
  });

  it('só permite selecionar todas depois de pesquisar as O.S.', async () => {
    render(<MaoObraMedicoesView clienteNome="Cliente Teste" contratoNumero="10/2026" inicio="2026-01-01" fim="2026-12-31"
      competencia="2026-06-01" setCompetencia={() => {}} dados={dados}
      permissoes={{ 'mao_obra.visualizar': true, 'mao_obra.fechar': true }}
      locais={[{ id: 'l1', descricao: 'Local A' }]} ocupado={false} executar={async () => {}}
      pesquisar={pesquisar as never} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Fechamento e versões' }));
    const botao = screen.getByRole('button', { name: 'Selecionar todas as O.S. da pesquisa' });
    expect(botao.hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Limpar seleção' }).hasAttribute('disabled')).toBe(true);
  });
});
