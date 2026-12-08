import type { ConfigMaoObra, MedicaoMaoObra } from './maoObra';
import { STATUS_MAO_OBRA, horasContratadas, horasPorPosto } from './maoObra';
import { inicioConteudoMaoObra, finalizarPdfMaoObra } from './maoObraCabecalhoPdf';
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
 return `Competência: ${s.medicao.competencia.slice(0,7)} | ${versao?`Fechamento versão ${versao}`:`Medição: ${STATUS_MAO_OBRA[s.medicao.situacao]}`} | Cobrança: ${s.configuracao.modalidade==='horas'?'Horas utilizadas':'Parcela mensal fixa'}`;
}
export async function prepararRelatoriosMaoObra(s:FechamentoMaoObra,cliente:string,contrato:string,versao:number){
 const [{jsPDF},{default:autoTable},ExcelJS]=await Promise.all([import('jspdf'),import('jspdf-autotable'),import('exceljs')]);
 const doc=new jsPDF({orientation:'landscape',format:'a4'});
 const cabecalho={titulo:'Mão de Obra e Medições',cliente,contrato,detalhe:detalheFechamentoMaoObra(s,versao)};
 const inicio=inicioConteudoMaoObra(doc,cabecalho);
 const tabela=(opcoes:Parameters<typeof autoTable>[1])=>autoTable(doc,{...opcoes,margin:{top:inicio,bottom:16,left:14,right:14}});
 const moeda=(n:number)=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 tabela({startY:inicio,head:[['Código SCO','Descrição do catálogo','Local','Data','Horas']],body:s.medicao.apontamentos.map(a=>{const item=itemCatalogoRelatorio(s.configuracao,{id:a.postoId});return [item.codigo,item.descricao,a.localNome,a.data.split('-').reverse().join('/'),a.horas];}),styles:{fontSize:8},headStyles:{fillColor:[30,65,85]}});
 tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['Código SCO','Descrição do catálogo','Horas utilizadas',s.configuracao.modalidade==='fixa'?'Valor de referência (não faturado)':'Valor medido (R$)']],body:s.medicao.resumo.postos.map(p=>{const item=itemCatalogoRelatorio(s.configuracao,p);return [item.codigo,item.descricao,p.utilizadas,moeda(p.valor)];}),styles:{fontSize:9}});
 if(s.saldos?.length)tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['Código SCO','Descrição do catálogo','Contratadas','Utilizadas no mês','Acumuladas','Saldo']],body:s.saldos.map(p=>{const item=itemCatalogoRelatorio(s.configuracao,p);return [item.codigo,item.descricao,p.contratadas,p.mes,p.acumuladas,p.saldo];}),styles:{fontSize:8}});
 if(s.ordens.length)tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['O.S. extra faturada','Local','Valor com BDI']],body:s.ordens.map(o=>[o.numero,o.local,moeda(o.valor)]),styles:{fontSize:9}});
 tabela({startY:(doc as any).lastAutoTable.finalY+10,head:[['Resumo','Valor']],body:[['Mão de obra fixa',moeda(s.valorMaoObra)],['O.S. extras selecionadas',moeda(s.valorOs)],['Total',moeda(s.total)]],styles:{fontSize:10}});
 await finalizarPdfMaoObra(doc,cabecalho);
 const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet('Fechamento');ws.addRows([['Cliente',cliente],['Contrato',contrato],['Competência',s.medicao.competencia.slice(0,7)],['Versão',versao||'Prévia'],['Mão de obra fixa (R$)',s.valorMaoObra],['O.S. extras (R$)',s.valorOs],['Total (R$)',{formula:'SUM(B5:B6)',result:s.total}]]);ws.getColumn(1).width=32;ws.getColumn(2).width=60;['B5','B6','B7'].forEach(k=>ws.getCell(k).numFmt='"R$" #,##0.00');
 const ap=wb.addWorksheet('Apontamentos');ap.addRow(['Código SCO','Descrição do catálogo','Local','Data','Horas']);s.medicao.apontamentos.forEach(a=>{const item=itemCatalogoRelatorio(s.configuracao,{id:a.postoId});ap.addRow([item.codigo,item.descricao,a.localNome,a.data,a.horas]);});
 const po=wb.addWorksheet('Postos');po.addRow(['Descrição do catálogo','Tabela','Código SCO','Quantidade de postos','Horas por posto','Total de horas contratadas','Valor hora (R$)','BDI (%)','Horas utilizadas','Valor medido (R$)']);s.configuracao.postos.forEach(p=>{const row=po.rowCount+1;const r=s.medicao.resumo.postos.find(x=>x.id===p.id);po.addRow([descricaoRelatorio(p.descricao),p.tabela,p.codigo,p.quantidade,horasPorPosto(p),horasContratadas(p),p.valorHora,s.configuracao.bdi,r?.utilizadas??0,{formula:`ROUND(G${row}*I${row}*(1+H${row}/100),2)`,result:r?.valor??0}]);});
 if(s.saldos?.length){const sh=wb.addWorksheet('Saldo de horas');sh.addRow(['Código SCO','Descrição do catálogo','Contratadas','Utilizadas no mês','Acumuladas','Saldo']);s.saldos.forEach(p=>{const item=itemCatalogoRelatorio(s.configuracao,p);sh.addRow([item.codigo,item.descricao,p.contratadas,p.mes,p.acumuladas,p.saldo]);});sh.columns.forEach(c=>{c.width=26;});}
 const os=wb.addWorksheet('OS extras');os.addRow(['Número','Local','Valor com BDI (R$)']);s.ordens.forEach(o=>os.addRow([o.numero,o.local,o.valor]));
 [ap,po,os].forEach(sheet=>{sheet.columns.forEach(col=>{col.width=26;});sheet.eachRow(row=>{row.alignment={vertical:'top',wrapText:true};});if(sheet===ap)sheet.getColumn(2).width=85;if(sheet===po)sheet.getColumn(1).width=85;sheet.views=[{state:'frozen',ySplit:1}];sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1E4155'}};});wb.eachSheet(sheet=>sheet.eachRow(row=>{row.font={...row.font,name:'Arial'};}));
 const bytes=await wb.xlsx.writeBuffer();return {pdf:doc.output('blob'),excel:new Blob([bytes as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})};
}
