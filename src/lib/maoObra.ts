import { z } from 'zod';
export const postoSchema = z.object({ id:z.string().uuid(), catalogoId:z.string().uuid(), funcao:z.string().trim().min(1).max(200), codigo:z.string().max(100), descricao:z.string().max(1000), tabela:z.string().max(100), quantidade:z.number().int().positive(), horas:z.number().finite().positive().max(1000000), horasTotal:z.number().finite().positive().max(1000000).optional(), valorHora:z.number().nonnegative() });
export const configMaoObraSchema = z.object({ modalidade:z.enum(['horas','fixa']), baseHoras:z.enum(['mensal','vigencia']), mes:z.number().int().min(1).max(12), ano:z.number().int().min(2000).max(2200), bdi:z.number().max(100), parcela:z.number().nonnegative(), postos:z.array(postoSchema).min(1).max(200) });
export const apontamentoSchema = z.object({id:z.string().uuid(),funcionarioId:z.string().uuid().optional(),funcionarioNome:z.string().max(200).optional(),postoId:z.string().uuid(),localId:z.string().uuid(),localNome:z.string().max(500),data:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),horas:z.number().finite().positive()});
// Normalize decimal input before sending numbers through the shared server schema.
export function interpretarHorasMaoObra(texto:string):number {
 const v=texto.trim();
 if(!/^(?:\d+(?:[.,]\d*)?|\d{1,3}(?:\.\d{3})+,\d+)$/.test(v))return NaN;
 const n=Number(v.includes(',')?v.replace(/\./g,'').replace(',','.'):v);
 return Number.isFinite(n)&&n>0?n:NaN;
}
export function validarApontamentoMaoObra(a:{postoSelecionado:boolean;localSelecionado:boolean;horas:number;data:string;competencia:string;inicio:string;fim:string}) {
 if(!a.postoSelecionado)return 'Selecione um código SCO da configuração de postos.';
 if(!a.localSelecionado)return 'Selecione o local do apontamento.';
 if(!Number.isFinite(a.horas)||a.horas<=0)return 'Informe horas utilizadas maiores que zero.';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(a.data)||a.data.slice(0,7)!==a.competencia.slice(0,7))return 'A data do apontamento deve estar dentro do mês da competência selecionada.';
 if((a.inicio&&a.data<a.inicio)||(a.fim&&a.data>a.fim))return 'A data do apontamento deve estar dentro da vigência do contrato.';
 return null;
}
export type ConfigMaoObra=z.infer<typeof configMaoObraSchema>;
export type PostoMaoObra=z.infer<typeof postoSchema>;
export type ApontamentoMaoObra=z.infer<typeof apontamentoSchema>;
export const opcoesPostosMaoObra=(postos:PostoMaoObra[])=>postos.map(p=>({id:p.id,descricao:`${p.codigo} — ${p.descricao}`,textoBusca:`${p.tabela} ${p.funcao}`}));
export const horasContratadas=(p:PostoMaoObra)=>p.horasTotal??p.quantidade*p.horas;
export const horasPorPosto=(p:PostoMaoObra)=>Number((horasContratadas(p)/p.quantidade).toFixed(4));
export const postoComTotal=(p:PostoMaoObra,total:number):PostoMaoObra=>({...p,horasTotal:total});
export const postoComHorasPorPosto=(p:PostoMaoObra,horas:number):PostoMaoObra=>({...p,horas,horasTotal:horas*p.quantidade});
export interface ResumoMaoObra { horas:number; valor:number; postos:{id:string;funcao:string;contratadas:number;utilizadas:number;valor:number}[] }
export interface MedicaoMaoObra { id:string;competencia:string;situacao:string;revisao:number;apontamentos:ApontamentoMaoObra[];resumo:ResumoMaoObra }
export const centavos=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export function resumirMaoObra(c:ConfigMaoObra,apontamentos:ApontamentoMaoObra[]):ResumoMaoObra {
 const postos=c.postos.map(p=>{const utilizadas=apontamentos.filter(a=>a.postoId===p.id).reduce((s,a)=>s+a.horas,0);return {id:p.id,funcao:p.funcao,contratadas:horasContratadas(p),utilizadas,valor:centavos(utilizadas*p.valorHora*(1+c.bdi/100))};});
 return {postos,horas:postos.reduce((s,p)=>s+p.utilizadas,0),valor:c.modalidade==='fixa'?centavos(c.parcela*(1+c.bdi/100)):centavos(postos.reduce((s,p)=>s+p.valor,0))};
}
export function saldosMaoObra(c:ConfigMaoObra,medicoes:Pick<MedicaoMaoObra,'competencia'|'situacao'|'resumo'>[],competencia:string){
 return c.postos.map(p=>{const aprovadas=medicoes.filter(m=>['aprovada','fechada'].includes(m.situacao));const usadas=(lista:typeof aprovadas)=>lista.reduce((s,m)=>s+(m.resumo.postos.find(x=>x.id===p.id)?.utilizadas??0),0);const mes=usadas(aprovadas.filter(m=>m.competencia===competencia));const acumuladas=usadas(aprovadas);const contratadas=horasContratadas(p);return {id:p.id,funcao:p.funcao,contratadas,mes,acumuladas,saldo:contratadas-(c.baseHoras==='mensal'?mes:acumuladas)};});
}
export function validarAcaoMaoObra(acao:string,situacao:string,permissoes:Record<string,boolean>,justificativa:string,excedente=false){
 const chave=acao==='enviar'||acao==='salvar'?'apontar':acao;
 if(!permissoes[`mao_obra.${chave}`]) return 'Você não possui autorização para esta ação.';
 if(acao==='aprovar'&&situacao!=='aguardando')return 'A medição precisa estar aguardando aprovação.';
 if(acao==='fechar'&&situacao!=='aprovada')return 'Somente medições aprovadas entram no fechamento.';
 if(acao==='salvar'&&situacao!=='rascunho')return 'Reabra a medição antes de editar.';
 if(acao==='reabrir'&&situacao==='fechada'&&!permissoes['mao_obra.reabrir_fechamento'])return 'Você não possui autorização para reabrir o fechamento.';
 if((acao==='reabrir'||acao==='aprovar'&&excedente)&&justificativa.trim().length<5)return 'Informe uma justificativa de ao menos 5 caracteres.';
 if(acao==='aprovar'&&excedente&&!permissoes['mao_obra.excedentes'])return 'Horas excedentes exigem autorização específica.';
 return null;
}
export const STATUS_MAO_OBRA:Record<string,string>={rascunho:'Rascunho',aguardando:'Aguardando aprovação',aprovada:'Aprovada',fechada:'Fechada'};
const MESES_MAO_OBRA=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
/** Período do relatório sempre em Mês/Ano, ex.: Novembro/2026. */
export function nomeMesAnoMaoObra(competencia:string){
 const [a,m]=String(competencia??'').slice(0,7).split('-').map(Number);
 if(!a||!m||m<1||m>12)return String(competencia??'').slice(0,7);
 return `${MESES_MAO_OBRA[m-1]}/${a}`;
}
/** Período do mês da competência: do primeiro ao último dia, ex.: 01/11/2026 a 30/11/2026. */
export function periodoMensalMaoObra(competencia:string){
 const [a,m]=String(competencia??'').slice(0,7).split('-').map(Number);
 if(!a||!m||m<1||m>12)return String(competencia??'').slice(0,7);
 const dois=(n:number)=>String(n).padStart(2,'0');
 return `${dois(1)}/${dois(m)}/${a} a ${dois(new Date(a,m,0).getDate())}/${dois(m)}/${a}`;
}

export const executarMaoObraSchema=z.object({clienteId:z.string().uuid(),contratoId:z.string().uuid(),competencia:z.string().regex(/^\d{4}-\d{2}-01$/),acao:z.enum(["configurar","salvar","enviar","aprovar","reabrir","fechar"]),revisao:z.number().int().nonnegative(),configuracao:configMaoObraSchema.optional(),apontamentos:z.array(apontamentoSchema).max(1000).optional(),justificativa:z.string().max(2000).default(""),osIds:z.array(z.string().uuid()).max(1000).default([])});
export type ExecutarMaoObraInput=z.infer<typeof executarMaoObraSchema>;

const competenciaCopiaSchema=z.string().regex(/^(?:20\d{2}|21\d{2}|2200)-(?:0[1-9]|1[0-2])-01$/);
export const copiarMaoObraSchema=z.object({clienteId:z.string().uuid(),contratoId:z.string().uuid(),origem:competenciaCopiaSchema,destino:competenciaCopiaSchema,revisao:z.number().int().nonnegative()}).refine(d=>d.origem!==d.destino,{message:'Escolha um mês diferente da medição original.'});
export function validarDestinoCopiaMaoObra(origem:string,destino:string,inicio:string,fim:string,medicoes:Pick<MedicaoMaoObra,'competencia'>[]){
 if(!competenciaCopiaSchema.safeParse(destino).success)return 'Informe o mês de destino.';
 if(origem===destino)return 'Escolha um mês diferente da medição original.';
 if((inicio&&destino.slice(0,7)<inicio.slice(0,7))||(fim&&destino.slice(0,7)>fim.slice(0,7)))return 'O mês de destino deve estar dentro da vigência do contrato.';
 if(medicoes.some(m=>m.competencia===destino))return 'Já existe uma medição no mês de destino. Nenhuma medição será substituída.';
 return null;
}

// O banco aceita no máximo 1000 O.S. em um fechamento (executarMaoObraSchema e mao_obra_executar).
export const LIMITE_OS_FECHAMENTO = 1000;
export const PAGINA_OS_FECHAMENTO = 20;

// Reúne todas as O.S. da pesquisa, página por página, sem repetir as que já estavam selecionadas.
export async function coletarTodasOsFechamento<T extends { id: string }>(
  selecionadas: T[],
  buscarPagina: (pagina: number) => Promise<T[]>,
  limite = LIMITE_OS_FECHAMENTO,
  tamanhoPagina = PAGINA_OS_FECHAMENTO,
): Promise<{ selecionadas: T[]; adicionadas: number; atingiuLimite: boolean }> {
  const vistas = new Set(selecionadas.map(o => o.id));
  const encontradas: T[] = [];
  let pagina = 0;
  let atingiuLimite = false;
  for (;;) {
    const linhas = await buscarPagina(pagina);
    for (const o of linhas) if (!vistas.has(o.id)) { vistas.add(o.id); encontradas.push(o); }
    if (selecionadas.length + encontradas.length >= limite) { atingiuLimite = true; break; }
    if (linhas.length < tamanhoPagina) break;
    pagina++;
  }
  const incluidas = encontradas.slice(0, Math.max(0, limite - selecionadas.length));
  return { selecionadas: [...selecionadas, ...incluidas], adicionadas: incluidas.length, atingiuLimite };
}
