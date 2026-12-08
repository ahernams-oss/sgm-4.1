import {describe,it,expect,vi} from 'vitest';
vi.mock('./maoObraCapasPdf',()=>({adicionarCapasFechamento:async(pdf:Blob)=>pdf}));
import {itemCatalogoRelatorio,descricaoRelatorio,detalheFechamentoMaoObra,prepararRelatoriosMaoObra,type FechamentoMaoObra} from './maoObraRelatorio';
import type {ConfigMaoObra} from './maoObra';
const config:ConfigMaoObra={modalidade:'horas',baseHoras:'mensal',mes:11,ano:2026,bdi:0,parcela:0,postos:[{id:'p',catalogoId:'c',codigo:'MO 01.001.0010',descricao:'Eletricista de instalação e manutenção — descrição original SCO',tabela:'SCO',funcao:'Nome editado da função',quantidade:1,horas:2200,valorHora:25.52}]};
describe('Identificação do catálogo nos relatórios de mão de obra',()=>{
 it('usa código e descrição originais e não o nome editado da função',()=>expect(itemCatalogoRelatorio(config,{id:'p',funcao:'Outra função'})).toEqual({codigo:'MO 01.001.0010',descricao:config.postos[0].descricao}));
 it('resolve saldos legados por função única',()=>expect(itemCatalogoRelatorio(config,{funcao:'Nome editado da função'}).codigo).toBe('MO 01.001.0010'));
 it('não inventa correspondência para função ambígua ou ID ausente',()=>{expect(itemCatalogoRelatorio({...config,postos:[...config.postos,{...config.postos[0],id:'p2',codigo:'OUTRO'}]},{funcao:'Nome editado da função'}).codigo).toBe('Não identificado');expect(itemCatalogoRelatorio(config,{id:'desconhecido',funcao:'Nome editado da função'}).codigo).toBe('Não identificado');});
});
describe('Marca (desonerado) fora dos relatórios de mão de obra',()=>{
 it('retira a marca do fim da descrição sem alterar o restante do texto',()=>{
  expect(descricaoRelatorio('Bombeiro hidraulico (inclusive encargos sociais).(desonerado)')).toBe('Bombeiro hidraulico (inclusive encargos sociais)');
  expect(descricaoRelatorio('Servente (DESONERADO)')).toBe('Servente');
  expect(descricaoRelatorio('Pedreiro (desonerada)')).toBe('Pedreiro');
  expect(descricaoRelatorio('Eletricista (inclusive encargos sociais)')).toBe('Eletricista (inclusive encargos sociais)');
 });
 it('aplica a mesma limpeza na identificação do posto',()=>expect(itemCatalogoRelatorio({...config,postos:[{...config.postos[0],descricao:'Pedreiro (inclusive encargos sociais).(desonerado)'}]},{id:'p'}).descricao).toBe('Pedreiro (inclusive encargos sociais)'));
});
const fechamento:FechamentoMaoObra={configuracao:config,medicao:{id:'m',competencia:'2026-11-01',situacao:'aprovada',revisao:0,apontamentos:[],resumo:{horas:0,valor:0,postos:[]}},ordens:[],valorMaoObra:0,valorOs:0,total:0};
describe('Cabeçalho do fechamento de mão de obra',()=>{
 it('não mostra o BDI na linha de identificação',()=>{
  const linha=detalheFechamentoMaoObra(fechamento,1);
  expect(linha).not.toContain('BDI');
  expect(linha).toContain('Competência: Novembro/2026');
  expect(linha).toContain('Fechamento versão 1');
 });
});
describe('Bloco de apontamentos fora do relatório de fechamento',()=>{
 it('não gera a aba de apontamentos no Excel do fechamento',async()=>{
  const s:FechamentoMaoObra={...fechamento,medicao:{...fechamento.medicao,apontamentos:[{id:'a',postoId:'p',localId:'l',localNome:'ACADEMIA - IRAJÁ',data:'2026-11-01',horas:555}]}};
  const {pdf,excel}=await prepararRelatoriosMaoObra(s,'Cliente X','021/2026',1);
  expect(pdf).toBeInstanceOf(Blob);
  const [{default:ExcelJS}]=await Promise.all([import('exceljs')]);
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await excel.arrayBuffer()));
  expect(wb.worksheets.map(w=>w.name)).not.toContain('Apontamentos');
  expect(wb.worksheets.map(w=>w.name)).toContain('Postos');
 });
});
