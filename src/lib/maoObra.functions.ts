import { createMiddleware, createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { executarMaoObraSchema, copiarMaoObraSchema } from './maoObra';
const sessaoMaoObra=createMiddleware({type:'function'}).client(async({next})=>{const {supabase}=await import('@/integrations/supabase/client');const {data}=await supabase.auth.getSession();if(!data.session)throw new Error('Sua sessão expirou. Entre novamente.');return next({headers:{Authorization:`Bearer ${data.session.access_token}`}});});
const base=z.object({clienteId:z.string().uuid(),contratoId:z.string().uuid(),competencia:z.string().regex(/^\d{4}-\d{2}-01$/)});
export const copiarMaoObra=createServerFn({method:'POST'}).middleware([sessaoMaoObra,requireSupabaseAuth]).inputValidator(d=>copiarMaoObraSchema.parse(d)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('mao_obra_copiar',{_cliente:data.clienteId,_contrato:data.contratoId,_origem:data.origem,_destino:data.destino,_revisao:data.revisao});
 if(error)throw new Error(error.message);return result;
});
export const consultarMaoObra=createServerFn({method:'POST'}).middleware([sessaoMaoObra,requireSupabaseAuth]).inputValidator(d=>base.parse(d)).handler(async({data,context})=>{
 const {data:permitido,error:pe}=await context.supabase.rpc('mao_obra_permitido',{_acao:'visualizar',_cliente:data.clienteId});if(pe||!permitido)throw new Error('Você não possui autorização para consultar este cliente.');
 const {data:bloco,error}=await context.supabase.from('mao_obra_contratos').select('*').eq('cliente_id',data.clienteId).eq('contrato_id',data.contratoId).maybeSingle();if(error)throw new Error('Não foi possível consultar a configuração.');
 if(!bloco)return {bloco:null,medicao:null,medicoes:[],historico:[],versoes:[]};
 const [atual,medicoes,historico]=await Promise.all([
 context.supabase.from('mao_obra_medicoes').select('*').eq('bloco_id',bloco.id).eq('competencia',data.competencia).maybeSingle(),
 context.supabase.from('mao_obra_medicoes').select('id,competencia,situacao,revisao,resumo').eq('bloco_id',bloco.id).order('competencia',{ascending:false}).limit(1000),
 context.supabase.from('mao_obra_historico').select('id,acao,justificativa,usuario_nome,created_at,versao,medicao_id').eq('bloco_id',bloco.id).order('created_at',{ascending:false}).limit(50)]);
 if((medicoes.data?.length??0)===1000){for(let pagina=1;pagina<3;pagina++){const {data:mais,error:em}=await context.supabase.from('mao_obra_medicoes').select('id,competencia,situacao,revisao,resumo').eq('bloco_id',bloco.id).order('competencia',{ascending:false}).range(pagina*1000,pagina*1000+999);if(em)throw new Error('Não foi possível consultar todo o saldo.');medicoes.data?.push(...(mais??[]));if((mais?.length??0)<1000)break;}}
 if(atual.error||medicoes.error||historico.error)throw new Error('Não foi possível consultar as medições e o histórico.');
 const versoes=atual.data?await context.supabase.from('mao_obra_historico').select('id,versao,created_at,usuario_nome').eq('medicao_id',atual.data.id).eq('acao','fechar').order('versao',{ascending:false}).limit(100):{data:[],error:null};
 if(versoes.error)throw new Error('Não foi possível consultar as versões.');
 return {bloco,medicao:atual.data,medicoes:medicoes.data??[],historico:historico.data??[],versoes:versoes.data??[]};
});
export const executarMaoObra=createServerFn({method:'POST'}).middleware([sessaoMaoObra,requireSupabaseAuth]).inputValidator(d=>executarMaoObraSchema.parse(d)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('mao_obra_executar',{_cliente:data.clienteId,_contrato:data.contratoId,_acao:data.acao,_revisao:data.revisao,_dados:{competencia:data.competencia,configuracao:data.configuracao,apontamentos:data.apontamentos,justificativa:data.justificativa,osIds:data.osIds}});
 if(error)throw new Error(error.message);return result;
});
export const pesquisarMaoObra=createServerFn({method:'POST'}).middleware([sessaoMaoObra,requireSupabaseAuth]).inputValidator(d=>base.extend({tipo:z.enum(['catalogo','os','versao','historico']),busca:z.string().max(150).default(''),tabela:z.string().max(100).default(''),mes:z.number().int().min(1).max(12).default(1),ano:z.number().int().min(2000).max(2200).default(2026),pagina:z.number().int().min(0).default(0),versaoId:z.string().uuid().optional()}).parse(d)).handler(async({data,context})=>{
 const {data:ok}=await context.supabase.rpc('mao_obra_permitido',{_acao:'visualizar',_cliente:data.clienteId});if(!ok)throw new Error('Acesso não autorizado.');
 const busca=data.busca.replace(/[%_(),]/g,' ').trim();
 if(data.tipo==='historico'){
 const {data:b}=await context.supabase.from('mao_obra_contratos').select('id').eq('cliente_id',data.clienteId).eq('contrato_id',data.contratoId).single();if(!b)throw new Error('Contrato não encontrado.');
 const {data:h,error}=await context.supabase.from('mao_obra_historico').select('id,acao,justificativa,usuario_nome,created_at').eq('bloco_id',b.id).order('created_at',{ascending:false}).range(data.pagina*50,data.pagina*50+49);if(error)throw new Error('Não foi possível consultar o histórico.');return {tipo:'historico' as const,valor:h??[]};
 }
 if(data.tipo==='versao'){
 const {data:b}=await context.supabase.from('mao_obra_contratos').select('id').eq('cliente_id',data.clienteId).eq('contrato_id',data.contratoId).single();
 if(!b||!data.versaoId)throw new Error('Versão não encontrada.');
 const {data:h,error}=await context.supabase.from('mao_obra_historico').select('snapshot,versao').eq('id',data.versaoId).eq('bloco_id',b.id).eq('acao','fechar').single();if(error)throw new Error('Versão não encontrada.');return {tipo:'versao' as const,valor:h};
 }
 if(data.tipo==='os'){
 const {data:r,error}=await context.supabase.rpc('mao_obra_ordens',{_cliente:data.clienteId,_competencia:data.competencia,_busca:busca,_pagina:data.pagina});if(error)throw new Error('Não foi possível pesquisar O.S. faturadas.');return {tipo:'os' as const,valor:r};
 }
 let q=context.supabase.from('scos').select('id,cod_sco,descricao_sco,tipo,unidade').in('unidade',['h','H','hora','HORAS','horas']).order('cod_sco').range(data.pagina*50,data.pagina*50+49);if(busca)q=q.or(`cod_sco.ilike.%${busca}%,descricao_sco.ilike.%${busca}%`);if(data.tabela)q=q.eq('tipo',data.tabela);
 const {data:r,error}=await q;if(error)throw new Error('Não foi possível pesquisar o catálogo.');
 const codigos=(r??[]).map(s=>s.cod_sco);if(!codigos.length)return {tipo:'catalogo' as const,valor:[]};
 const {data:precos,error:ep}=await context.supabase.from('i0_items').select('cod_sco,valor').in('cod_sco',codigos).eq('mes',data.mes).eq('ano',data.ano).limit(1000);if(ep)throw new Error('Não foi possível consultar os preços I0.');
 return {tipo:'catalogo' as const,valor:(r??[]).map(s=>{const valores=(precos??[]).filter(p=>p.cod_sco===s.cod_sco).map(p=>p.valor);const valido=valores.length>0&&valores.every(v=>v===valores[0]);return {...s,valorHora:valido?valores[0]:null};})};
});
