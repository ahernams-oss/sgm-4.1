import {describe,it,expect,vi} from 'vitest';
vi.mock('./maoObraCapasPdf',()=>({adicionarCapasFechamento:async(pdf:Blob)=>pdf}));
import {itemCatalogoRelatorio,descricaoRelatorio,detalheFechamentoMaoObra,prepararRelatoriosMaoObra,subtotaisFechamentoMaoObra,ordensPorLocal,type FechamentoMaoObra} from './maoObraRelatorio';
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
describe('Subtotais das tabelas do fechamento',()=>{
 const valores=[13836.15,13836.15,15301.35,30602.70,8707.95,5999.55,25513.35,7203.90];
 const horas=[555,555,555,1571.7875,555,185,185,370];
 const s:FechamentoMaoObra={...fechamento,configuracao:{...config,postos:valores.map((_,i)=>({...config.postos[0],id:`p${i}`}))},medicao:{...fechamento.medicao,resumo:{horas:4531.7875,valor:121001.10,postos:valores.map((valor,i)=>({id:`p${i}`,funcao:'Posto',contratadas:2200,utilizadas:horas[i],valor}))}},ordens:[0,69.53,0,32.66,210989.57].map((valor,i)=>({id:`o${i}`,numero:109+i,local:'ACADEMIA - IRAJÁ',valor})),valorMaoObra:121001.10,valorOs:211091.76,total:332092.86};
 it('soma as horas decimais e os valores dos postos, inclusive em cobrança fixa',()=>{
  const totais=subtotaisFechamentoMaoObra({...s,configuracao:{...s.configuracao,modalidade:'fixa'},valorMaoObra:10000});
  expect(totais.horas).toBeCloseTo(4531.7875,8);
  expect(totais.valorPostos).toBe(121001.10);
 });
 it('soma todas as O.S. extras, preservando valores zero e descontos',()=>{
  expect(subtotaisFechamentoMaoObra(s).valorOs).toBe(211091.76);
  expect(subtotaisFechamentoMaoObra({...s,ordens:[...s.ordens,{id:'desconto',numero:200,local:'Local',valor:-32.66}]}).valorOs).toBe(211059.10);
 });
 it('exporta os subtotais em células numéricas com fórmulas no Excel',async()=>{
  const {pdf,excel}=await prepararRelatoriosMaoObra(s,'Cliente de conferência','021/2026',1);
  const {default:ExcelJS}=await import('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.load(Buffer.from(await excel.arrayBuffer()));
  const postos=wb.getWorksheet('Postos')!;const os=wb.getWorksheet('OS extras')!;
  expect(postos.lastRow!.getCell(9).value).toEqual({formula:'SUM(I2:I9)',result:4531.7875});
  expect(postos.lastRow!.getCell(10).value).toEqual({formula:'SUM(J2:J9)',result:121001.10});
  expect(os.lastRow!.getCell(3).value).toEqual({formula:'SUM(C2:C6)',result:211091.76});
  if(process.env['MAO_OBRA_PDF_QA']){const {writeFile}=await import('node:fs/promises');await writeFile(process.env['MAO_OBRA_PDF_QA'],Buffer.from(await pdf.arrayBuffer()));}
 });
});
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

describe('Relatório versão 2: O.S. extras por local',()=>{
 const ordens=[{id:'1',numero:125,local:'BASE LITORÂNEA - LEBLON',valor:207.72},{id:'2',numero:114,local:'ACADEMIA - IRAJÁ',valor:21.06},{id:'3',numero:113,local:'',valor:10},{id:'4',numero:119,local:'academia - irajá ',valor:167.94},{id:'5',numero:126,local:'BASE LITORÂNEA - LEBLON',valor:0.1}];
 it('agrupa por local em ordem alfabética, sem local por último, com subtotal de cada grupo',()=>{
  const grupos=ordensPorLocal(ordens);
  expect(grupos.map(g=>[g.local,g.quantidade,g.subtotal])).toEqual([['ACADEMIA - IRAJÁ',2,189],['BASE LITORÂNEA - LEBLON',2,207.82],['Sem local informado',1,10]]);
  expect(grupos[0].ordens.map(o=>o.numero)).toEqual([114,119]);
 });
 it('a soma dos subtotais é igual ao total das O.S. extras',()=>expect(Math.round(ordensPorLocal(ordens).reduce((t,g)=>t+g.subtotal*100,0))).toBe(40682));
 it('gera PDF e Excel segmentados por local',async()=>{const r=await prepararRelatoriosMaoObra({...fechamento,ordens,valorOs:406.82,total:406.82},'Cliente','C-1',1,true);expect(r.pdf.size).toBeGreaterThan(1000);expect(r.excel.size).toBeGreaterThan(1000);});
});
