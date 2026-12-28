import type { ConfigMaoObra, MedicaoMaoObra } from './maoObra';
import { STATUS_MAO_OBRA, horasContratadas, horasPorPosto, nomeMesAnoMaoObra, periodoMensalMaoObra } from './maoObra';
import { inicioConteudoMaoObra, finalizarPdfMaoObra } from './maoObraCabecalhoPdf';
import { adicionarCapasFechamento } from './maoObraCapasPdf';
export interface FechamentoMaoObra { configuracao:ConfigMaoObra;medicao:MedicaoMaoObra;ordens:{id:string;numero:number;local:string;valor:number}[];valorMaoObra:number;valorOs:number;total:number;saldos?:{id?:string;funcao:string;contratadas:number;mes:number;acumuladas:number;saldo:number}[] }
/** Remove dos relatórios a marca "(desonerado)" que o catálogo traz no fim da descrição. */
export function descricaoRelatorio(descricao:string) {
 return descricao.replace(/\s*[.,;:\/-]?\s*\(\s*desonerad[oa]s?\s*\)/gi,'').replace(/\s*[.,;:\/-]\s*$/,'').trim();
}
export function itemCatalogoRelatorio(config:ConfigMaoObra,posto:{id?:string;funcao?:string}) {
 const candidatos=posto.id?config.postos.filter(p=>p.id===posto.id):config.postos.filter(p=>p.funcao===posto.funcao);
 const item=candidatos.length===1?candidatos[0]:undefined;
 return {codigo:item?.codigo??'Não identificado',descricao:item?.descricao?descricaoRelatorio(item.descricao):'Item do catálogo não identificado'};
}
/** Linha de identificação do fechamento no cabeçalho do PDF/Excel. */
export function detalheFechamentoMaoObra(s:FechamentoMaoObra,versao:number) {
 return `Competência: ${nomeMesAnoMaoObra(s.medicao.competencia)} | ${versao?`Fechamento versão ${versao}`:`Medição: ${STATUS_MAO_OBRA[s.medicao.situacao]}`} | Cobrança: ${s.configuracao.modalidade==='horas'?'Horas utilizadas':'Parcela mensal fixa'}`;
}
/** Subtotais das linhas exibidas, sem substituir os valores do fechamento. */
export function subtotaisFechamentoMaoObra(s:FechamentoMaoObra) {
 return {
  horas:s.medicao.resumo.postos.reduce((total,p)=>total+p.utilizadas,0),
  valorPostos:s.medicao.resumo.postos.reduce((total,p)=>total+Math.round(p.valor*100),0)/100,
  valorOs:s.ordens.reduce((total,o)=>total+Math.round(o.valor*100),0)/100,
 };
}
/** O.S. extras agrupadas por local (versão 2 do relatório): locais em ordem alfabética, sem local por último, subtotais em centavos inteiros. */
export function ordensPorLocal(ordens:FechamentoMaoObra['ordens']) {
 const grupos=new Map<string,{local:string;ordens:FechamentoMaoObra['ordens']}>();
 ordens.forEach(o=>{const local=(o.local??'').trim().replace(/\s+/g,' ');const chave=local.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const g=grupos.get(chave)??{local:local||'Sem local informado',ordens:[]};g.ordens.push(o);grupos.set(chave,g);});
 return [...grupos.entries()].sort(([a],[b])=>a===''?1:b===''?-1:a.localeCompare(b,'pt-BR',{numeric:true})).map(([,g])=>({local:g.local,ordens:[...g.ordens].sort((a,b)=>a.numero-b.numero),quantidade:g.ordens.length,subtotal:g.ordens.reduce((t,o)=>t+Math.round(o.valor*100),0)/100}));
}
export async function prepararRelatoriosMaoObra(s:FechamentoMaoObra,cliente:string,contrato:string,versao:number,porLocal=false){
 const [{jsPDF},{default:autoTable},ExcelJS]=await Promise.all([import('jspdf'),import('jspdf-autotable'),import('exceljs')]);
 const doc=new jsPDF({orientation:'landscape',format:'a4'});
 const cabecalho={titulo:porLocal?'Mão de Obra e Medições por Local':'Mão de Obra e Medições',cliente,contrato,detalhe:detalheFechamentoMaoObra(s,versao)};
 const inicio=inicioConteudoMaoObra(doc,cabecalho);
 const tabela=(opcoes:Parameters<typeof autoTable>[1])=>autoTable(doc,{...opcoes,margin:{top:inicio,bottom:16,left:14,right:14}});
 const moeda=(n:number)=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const subtotais=subtotaisFechamentoMaoObra(s);
 const estiloSubtotal={fillColor:[230,238,244] as [number,number,number],textColor:[0,0,0] as [number,number,number],fontStyle:'bold' as const};
 tabela({startY:inicio,head:[['Código SCO','Descrição do catálogo','Horas utilizadas',s.configuracao.modalidade==='fixa'?'Valor de referência (não faturado)':'Valor medido (R$)']],body:s.medicao.resumo.postos.map(p=>{const item=itemCatalogoRelatorio(s.configuracao,p);return [item.codigo,item.descricao,p.utilizadas,moeda(p.valor)];}),foot:[[{content:'Subtotal — Mão de obra',colSpan:2},subtotais.horas.toLocaleString('pt-BR',{maximumFractionDigits:8}),moeda(subtotais.valorPostos)]],showFoot:'lastPage',footStyles:estiloSubtotal,styles:{fontSize:9}});
 if(s.saldos?.length)tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['Código SCO','Descrição do catálogo','Contratadas','Utilizadas no mês','Acumuladas','Saldo']],body:s.saldos.map(p=>{const item=itemCatalogoRelatorio(s.configuracao,p);return [item.codigo,item.descricao,p.contratadas,p.mes,p.acumuladas,p.saldo];}),styles:{fontSize:8}});
 const locais=porLocal?ordensPorLocal(s.ordens):[];
 const estiloLocal={fillColor:[30,65,85] as [number,number,number],textColor:[255,255,255] as [number,number,number],fontStyle:'bold' as const};
 if(porLocal&&s.ordens.length){
  tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['O.S. extra faturada','Local','Valor com BDI']],body:locais.flatMap(g=>[[{content:`Local: ${g.local} — ${g.quantidade} O.S.`,colSpan:3,styles:estiloLocal}],...g.ordens.map(o=>[o.numero,g.local,moeda(o.valor)]),[{content:`Subtotal — ${g.local}`,colSpan:2,styles:estiloSubtotal},{content:moeda(g.subtotal),styles:estiloSubtotal}]]) as any,foot:[[{content:'Total — O.S. extras',colSpan:2},{content:moeda(subtotais.valorOs),styles:{halign:'right'}}]],showFoot:'lastPage',footStyles:estiloSubtotal,styles:{fontSize:9},columnStyles:{2:{halign:'right'}}});
  tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['Resumo por local','Quantidade de O.S.','Valor com BDI','% das O.S. extras']],body:locais.map(g=>[g.local,g.quantidade,moeda(g.subtotal),subtotais.valorOs?`${(g.subtotal/subtotais.valorOs*100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}%`:'—']),foot:[['Total',s.ordens.length,moeda(subtotais.valorOs),subtotais.valorOs?'100,00%':'—']],showFoot:'lastPage',footStyles:estiloSubtotal,styles:{fontSize:9},pageBreak:'avoid'});
 } else if(s.ordens.length)tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['O.S. extra faturada','Local','Valor com BDI']],body:s.ordens.map(o=>[o.numero,o.local,moeda(o.valor)]),foot:[[{content:'Subtotal — O.S. extras',colSpan:2},moeda(subtotais.valorOs)]],showFoot:'lastPage',footStyles:estiloSubtotal,styles:{fontSize:9}});
 tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['Resumo','Valor']],body:[['Mão de obra fixa',moeda(s.valorMaoObra)],['O.S. extras selecionadas',moeda(s.valorOs)],['Total',moeda(s.total)]],styles:{fontSize:10},...(porLocal?{pageBreak:'avoid' as const}:{})});
 await finalizarPdfMaoObra(doc,cabecalho);
 const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet('Fechamento');ws.addRows([['Cliente',cliente],['Contrato',contrato],['Competência',nomeMesAnoMaoObra(s.medicao.competencia)],['Versão',versao||'Prévia'],['Mão de obra fixa (R$)',s.valorMaoObra],['O.S. extras (R$)',s.valorOs],['Total (R$)',{formula:'SUM(B5:B6)',result:s.total}]]);ws.getColumn(1).width=32;ws.getColumn(2).width=60;['B5','B6','B7'].forEach(k=>ws.getCell(k).numFmt='"R$" #,##0.00');
 const po=wb.addWorksheet('Postos');po.addRow(['Descrição do catálogo','Tabela','Código SCO','Quantidade de postos','Horas por posto','Total de horas contratadas','Valor hora (R$)','BDI (%)','Horas utilizadas','Valor medido (R$)']);s.configuracao.postos.forEach(p=>{const row=po.rowCount+1;const r=s.medicao.resumo.postos.find(x=>x.id===p.id);po.addRow([descricaoRelatorio(p.descricao),p.tabela,p.codigo,p.quantidade,horasPorPosto(p),horasContratadas(p),p.valorHora,s.configuracao.bdi,r?.utilizadas??0,{formula:`ROUND(G${row}*I${row}*(1+H${row}/100),2)`,result:r?.valor??0}]);});
 if(s.saldos?.length){const sh=wb.addWorksheet('Saldo de horas');sh.addRow(['Código SCO','Descrição do catálogo','Contratadas','Utilizadas no mês','Acumuladas','Saldo']);s.saldos.forEach(p=>{const item=itemCatalogoRelatorio(s.configuracao,p);sh.addRow([item.codigo,item.descricao,p.contratadas,p.mes,p.acumuladas,p.saldo]);});sh.columns.forEach(c=>{c.width=26;});}
 const os=wb.addWorksheet('OS extras');os.addRow(['Número','Local','Valor com BDI (R$)']);
 const linhasSubtotalLocal:number[]=[];
 if(porLocal)locais.forEach(g=>{const inicioGrupo=os.rowCount+1;g.ordens.forEach(o=>os.addRow([o.numero,g.local,o.valor]));const sub=os.addRow([`Subtotal — ${g.local} (${g.quantidade} O.S.)`]);os.mergeCells(sub.number,1,sub.number,2);sub.getCell(3).value={formula:`SUM(C${inicioGrupo}:C${sub.number-1})`,result:g.subtotal};sub.font={bold:true};sub.eachCell(cell=>{cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE6EEF4'}};});linhasSubtotalLocal.push(sub.number);});
 else s.ordens.forEach(o=>os.addRow([o.numero,o.local,o.valor]));
 if(porLocal){const rl=wb.addWorksheet('Resumo por local');rl.addRow(['Local','Quantidade de O.S.','Valor com BDI (R$)']);locais.forEach(g=>rl.addRow([g.local,g.quantidade,g.subtotal]));const tot=rl.addRow(['Total',{formula:locais.length?`SUM(B2:B${rl.rowCount})`:'0',result:s.ordens.length},{formula:locais.length?`SUM(C2:C${rl.rowCount})`:'0',result:subtotais.valorOs}]);tot.font={bold:true};rl.getColumn(1).width=60;rl.getColumn(2).width=22;rl.getColumn(3).width=26;rl.getColumn(3).numFmt='"R$" #,##0.00';rl.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};rl.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1E4155'}};}
 const subtotalPostos=po.addRow(['Subtotal — Mão de obra']);
 po.mergeCells(subtotalPostos.number,1,subtotalPostos.number,8);
 const postosExcel=s.configuracao.postos.map(p=>s.medicao.resumo.postos.find(r=>r.id===p.id));
 subtotalPostos.getCell(9).value={formula:po.rowCount>2?`SUM(I2:I${po.rowCount-1})`:'0',result:postosExcel.reduce((t,p)=>t+(p?.utilizadas??0),0)};
 subtotalPostos.getCell(10).value={formula:po.rowCount>2?`SUM(J2:J${po.rowCount-1})`:'0',result:postosExcel.reduce((t,p)=>t+Math.round((p?.valor??0)*100),0)/100};
 po.getColumn(9).numFmt='#,##0.########';po.getColumn(10).numFmt='"R$" #,##0.00';
 const subtotalOs=os.addRow([porLocal?'Total — O.S. extras':'Subtotal — O.S. extras']);os.mergeCells(subtotalOs.number,1,subtotalOs.number,2);
 subtotalOs.getCell(3).value={formula:porLocal?(linhasSubtotalLocal.length?linhasSubtotalLocal.map(n=>`C${n}`).join('+'):'0'):os.rowCount>2?`SUM(C2:C${os.rowCount-1})`:'0',result:subtotais.valorOs};os.getColumn(3).numFmt='"R$" #,##0.00';
 [subtotalPostos,subtotalOs].forEach(row=>{row.font={bold:true};row.eachCell(cell=>{cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE6EEF4'}};});});
 [po,os].forEach(sheet=>{sheet.columns.forEach(col=>{col.width=26;});sheet.eachRow(row=>{row.alignment={vertical:'top',wrapText:true};});if(sheet===po)sheet.getColumn(1).width=85;sheet.views=[{state:'frozen',ySplit:1}];sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1E4155'}};});wb.eachSheet(sheet=>sheet.eachRow(row=>{row.font={...row.font,name:'Arial'};}));
 const bytes=await wb.xlsx.writeBuffer();return {pdf:await adicionarCapasFechamento(doc.output('blob'),{cliente,contrato,periodo:periodoMensalMaoObra(s.medicao.competencia)}),excel:new Blob([bytes as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})};
}
