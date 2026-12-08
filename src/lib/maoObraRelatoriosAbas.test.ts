import { describe, it, expect } from 'vitest';
import { relatorioFechamento, periodoCompetencia } from './maoObraRelatoriosAbas';
const config = { modalidade: 'horas' as const, baseHoras: 'vigencia' as const, mes: 9, ano: 2026, bdi: 0, parcela: 0, postos: [{ id: '00000000-0000-4000-8000-000000000001', catalogoId: '00000000-0000-4000-8000-000000000002', funcao: 'Bombeiro', codigo: 'SC 09.05.0250 (/)', descricao: 'Bombeiro Hidráulico', tabela: 'SCO', quantidade: 3, horas: 2220, valorHora: 24.93 }] };
describe('relatório de fechamento no modelo da planilha', () => {
  it('custo total do posto = quantidade de horas × custo unitário e total geral = mão de obra + material', () => {
    const r = relatorioFechamento({ configuracao: config, medicao: { id: '', competencia: '2026-09-01', situacao: 'aprovada', revisao: 0, apontamentos: [], resumo: { horas: 0, valor: 121001.1, postos: [] } }, ordens: [{ id: 'a', numero: 1, local: 'X', valor: 234421.09 }], valorMaoObra: 121001.1, valorOs: 234421.09, total: 355422.19 }, '2026-09-01');
    expect(r.tabelas[0].linhas[0][7]).toBe(166033.8);
    expect(r.tabelas[0].totais?.at(-1)?.valor).toBe(355422.19);
  });
  it('período cobre o mês inteiro', () => { expect(periodoCompetencia('2026-09-01')).toBe('01/09/2026 A 30/09/2026'); });
  it('não exibe a marca (desonerado) do catálogo nas descrições', () => {
    const c = { ...config, postos: [{ ...config.postos[0], descricao: 'Bombeiro Hidráulico (inclusive encargos sociais).(desonerado)' }] };
    const r = relatorioFechamento({ configuracao: c, medicao: { id: '', competencia: '2026-09-01', situacao: 'aprovada', revisao: 0, apontamentos: [], resumo: { horas: 0, valor: 0, postos: [] } }, ordens: [], valorMaoObra: 0, valorOs: 0, total: 0 }, '2026-09-01');
    expect(r.tabelas[0].linhas[0][2]).toBe('Bombeiro Hidráulico (inclusive encargos sociais)');
  });
});
