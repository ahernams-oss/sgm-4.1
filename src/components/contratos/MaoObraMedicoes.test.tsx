// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MaoObraMedicoesView, ResumoVersaoFechamento, type DadosMaoObra } from './MaoObraMedicoes';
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

describe('Resumo da versão preservada', () => {
  const snapshot = { configuracao: config, medicao, ordens: Array.from({ length: 23 }, (_, i) => ({ id: `os-${i}`, numero: i + 1, local: 'Local A', valor: 100 })), valorMaoObra: 1000, valorOs: 2300, total: 3300 };
  it('não monta a lista enquanto recolhido e exibe dez registros por página', async () => {
    render(<ResumoVersaoFechamento versao={1} snapshot={snapshot}/>);
    expect(screen.queryByRole('list', { name: 'O.S. da versão do fechamento' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Exibir resumo do fechamento' }));
    const lista = screen.getByRole('list', { name: 'O.S. da versão do fechamento' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(10);
    expect(within(lista).getByText('O.S. 1 — Local A — R$ 100,00')).toBeTruthy();
    expect(screen.getByText('Total: R$ 3.300,00')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(within(lista).getAllByRole('listitem')).toHaveLength(10);
    expect(within(lista).getByText('O.S. 11 — Local A — R$ 100,00')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(within(lista).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Próxima página' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Total: R$ 3.300,00')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(within(lista).getByText('O.S. 11 — Local A — R$ 100,00')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar resumo do fechamento' }));
    expect(screen.queryByRole('list', { name: 'O.S. da versão do fechamento' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Exibir resumo do fechamento' }));
    expect(screen.getByText('Página 1 de 3 · 23 registros')).toBeTruthy();
  });
  it('mantém uma versão sem O.S. navegável sem páginas vazias adicionais', async () => {
    render(<ResumoVersaoFechamento versao={1} snapshot={{ ...snapshot, ordens: [] }}/>);
    await userEvent.click(screen.getByRole('button', { name: 'Exibir resumo do fechamento' }));
    expect(screen.getByText('Nenhuma O.S. nesta versão.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Página anterior' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Próxima página' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('Cópia da medição mensal',()=>{
 const comApontamentos={...dados,medicao:{...medicao,situacao:'fechada',revisao:3,apontamentos:[{id:'a1',postoId:'p1',localId:'l1',localNome:'Local A',data:'2026-06-01',horas:2220}]}};
 function montar(copiar:ReturnType<typeof vi.fn>,permissao=true,existentes:MedicaoMaoObra[]=[]){
 render(<MaoObraMedicoesView clienteNome="Cliente Teste" contratoNumero="10/2026" inicio="2026-01-01" fim="2026-12-31" competencia="2026-06-01" setCompetencia={()=>{}} dados={{...comApontamentos,medicoes:existentes}} permissoes={{'mao_obra.visualizar':true,'mao_obra.apontar':permissao}} locais={[]} ocupado={false} executar={async()=>{}} pesquisar={async()=>[]} copiar={copiar}/>);
 }
 it('copia uma medição fechada somente após confirmação, sem aprová-la',async()=>{
 const copiar=vi.fn(async()=>{});montar(copiar);
 await userEvent.click(screen.getByRole('button',{name:'Copiar medição para outro mês'}));
 const mes=screen.getByLabelText('Mês de destino');
 const {fireEvent}=await import('@testing-library/react');fireEvent.change(mes,{target:{value:'2026-07'}});
 await userEvent.click(screen.getByRole('button',{name:'Continuar cópia'}));expect(copiar).not.toHaveBeenCalled();
 await userEvent.click(screen.getByRole('button',{name:'Confirmar cópia e enviar para aprovação'}));
 expect(copiar).toHaveBeenCalledWith('2026-07-01',3);
 expect(comApontamentos.medicao.situacao).toBe('fechada');
 });
 it('não oferece cópia sem permissão para apontar',()=>{montar(vi.fn(),false);expect(screen.queryByRole('button',{name:'Copiar medição para outro mês'})).toBeNull();});
 it('bloqueia um mês já cadastrado',async()=>{
 const copiar=vi.fn();montar(copiar,true,[{...medicao,competencia:'2026-07-01'}]);
 await userEvent.click(screen.getByRole('button',{name:'Copiar medição para outro mês'}));
 const {fireEvent}=await import('@testing-library/react');fireEvent.change(screen.getByLabelText('Mês de destino'),{target:{value:'2026-07'}});
 await userEvent.click(screen.getByRole('button',{name:'Continuar cópia'}));
 expect(screen.getByRole('alert').textContent).toContain('Já existe');expect(copiar).not.toHaveBeenCalled();
 });
});

