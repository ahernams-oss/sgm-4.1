import {describe,it,expect} from 'vitest';
import {interpretarHorasMaoObra,validarApontamentoMaoObra,opcoesPostosMaoObra,apontamentoSchema,resumirMaoObra,saldosMaoObra,validarAcaoMaoObra,configMaoObraSchema,horasContratadas,horasPorPosto,postoComTotal,postoComHorasPorPosto,coletarTodasOsFechamento,periodoMensalMaoObra,LIMITE_OS_FECHAMENTO,type ConfigMaoObra,type ApontamentoMaoObra} from './maoObra';
import {temPermissao} from './permissoes';
const c:ConfigMaoObra={modalidade:'horas',baseHoras:'vigencia',mes:6,ano:2026,bdi:18,parcela:1000,postos:[{id:'p',catalogoId:'i',codigo:'1',descricao:'Eletricista',tabela:'SINAPI',funcao:'Eletricista',quantidade:2,horas:100,valorHora:10}]};
const a=[{id:'a',funcionarioId:'f',funcionarioNome:'Pessoa',postoId:'p',localId:'l',localNome:'Local',data:'2026-06-01',horas:40}] as ApontamentoMaoObra[];
const m={competencia:'2026-06-01',situacao:'aprovada',resumo:resumirMaoObra(c,a)};
describe('Mão de obra fixa por contrato',()=>{
 it('cobra horas efetivas pela tabela e BDI',()=>expect(resumirMaoObra(c,a).valor).toBe(472));
 it('BDI negativo aplica desconto',()=>expect(resumirMaoObra({...c,bdi:-10},a).valor).toBe(360));
 it('parcela fixa independe das horas e preserva consumo',()=>{const r=resumirMaoObra({...c,modalidade:'fixa'},a);expect(r.valor).toBe(1180);expect(r.horas).toBe(40);});
 it('horas contratadas multiplicam a quantidade de postos',()=>expect(resumirMaoObra(c,a).postos[0].contratadas).toBe(200));
 it('total de horas editado substitui a multiplicação',()=>{const t={...c,postos:[postoComTotal(c.postos[0],150)]};expect(resumirMaoObra(t,a).postos[0].contratadas).toBe(150);expect(saldosMaoObra(t,[{...m,resumo:resumirMaoObra(t,a)}],m.competencia)[0].saldo).toBe(110);});
 it('editar o total mantém as horas por posto coerentes',()=>{const t=postoComTotal(c.postos[0],150);expect(horasContratadas(t)).toBe(150);expect(horasPorPosto(t)).toBe(75);});
 it('editar as horas por posto atualiza o total',()=>{const t=postoComHorasPorPosto(c.postos[0],80);expect(horasContratadas(t)).toBe(160);expect(horasPorPosto(t)).toBe(80);});
 it('configuração aceita total de horas e rejeita total zero',()=>{const posto={...c.postos[0],id:'00000000-0000-4000-8000-000000000001',catalogoId:'00000000-0000-4000-8000-000000000002'};expect(configMaoObraSchema.safeParse({...c,postos:[{...posto,horasTotal:150}]}).success).toBe(true);expect(configMaoObraSchema.safeParse({...c,postos:[{...posto,horasTotal:0}]}).success).toBe(false);});
 it('aprovação baixa horas e reabertura as devolve',()=>{expect(saldosMaoObra(c,[m],m.competencia)[0].saldo).toBe(160);expect(saldosMaoObra(c,[{...m,situacao:'rascunho'}],m.competencia)[0].saldo).toBe(200);});
 it('aguardando aprovação não consome saldo',()=>expect(saldosMaoObra(c,[{...m,situacao:'aguardando'}],m.competencia)[0].saldo).toBe(200));
 it('base mensal não baixa de outro mês; vigência acumula',()=>{const meses=[m,{...m,competencia:'2026-07-01'}];expect(saldosMaoObra({...c,baseHoras:'mensal'},meses,m.competencia)[0]).toMatchObject({mes:40,acumuladas:80,saldo:160});expect(saldosMaoObra(c,meses,m.competencia)[0].saldo).toBe(120);});
 it('fechada continua consumindo horas',()=>expect(saldosMaoObra(c,[{...m,situacao:'fechada'}],m.competencia)[0].saldo).toBe(160));
 it('excedente autorizado permanece visível como saldo negativo',()=>expect(saldosMaoObra(c,[{...m,resumo:resumirMaoObra(c,[{...a[0],horas:210}])}],m.competencia)[0].saldo).toBe(-10));
 it('não altera apontamentos ao calcular',()=>{const antes=JSON.stringify(a);resumirMaoObra(c,a);expect(JSON.stringify(a)).toBe(antes);});
});
describe('Permissões, excedentes e correções',()=>{
 const perms={'mao_obra.aprovar':true,'mao_obra.reabrir':true,'mao_obra.fechar':true,'mao_obra.apontar':true};
 it('cargo de acesso total não substitui autorização específica',()=>expect(temPermissao(true,{},'mao_obra.aprovar')).toBe(false));
 it('perfil explicitamente autorizado pode aprovar',()=>expect(temPermissao(true,perms,'mao_obra.aprovar')).toBe(true));
 it('excedente não é liberado só por aprovação comum',()=>expect(validarAcaoMaoObra('aprovar','aguardando',perms,'Motivo válido',true)).toContain('autorização específica'));
 it('excedente exige justificativa',()=>expect(validarAcaoMaoObra('aprovar','aguardando',{...perms,'mao_obra.excedentes':true},'',true)).toContain('justificativa'));
 it('permite excedente com permissão e motivo',()=>expect(validarAcaoMaoObra('aprovar','aguardando',{...perms,'mao_obra.excedentes':true},'Motivo válido',true)).toBeNull());
 it('reabertura antes do fechamento exige justificativa',()=>expect(validarAcaoMaoObra('reabrir','aprovada',perms,'')).toContain('justificativa'));
 it('reabertura após fechamento exige permissão própria',()=>expect(validarAcaoMaoObra('reabrir','fechada',perms,'Motivo válido')).toContain('reabrir o fechamento'));
 it('permite reabrir fechamento com ambas permissões e motivo',()=>expect(validarAcaoMaoObra('reabrir','fechada',{...perms,'mao_obra.reabrir_fechamento':true},'Motivo válido')).toBeNull());
 it('somente aprovada entra no fechamento',()=>{expect(validarAcaoMaoObra('fechar','rascunho',perms,'')).toContain('aprovadas');expect(validarAcaoMaoObra('fechar','aprovada',perms,'')).toBeNull();});
 it('não permite editar diretamente uma medição aprovada',()=>expect(validarAcaoMaoObra('salvar','aprovada',perms,'')).toContain('Reabra'));
 it('reaberta exige nova aprovação antes de fechar',()=>expect(validarAcaoMaoObra('fechar','rascunho',perms,'')).toContain('aprovadas'));
 it('ação sem autorização é bloqueada',()=>expect(validarAcaoMaoObra('aprovar','aguardando',{},'')).toContain('autorização'));
 it('configuração rejeita BDI acima de 100',()=>expect(configMaoObraSchema.safeParse({...c,bdi:101}).success).toBe(false));
});

describe('Validação específica de apontamentos',()=>{
 const entrada={postoSelecionado:true,localSelecionado:true,horas:220,data:'2026-11-01',competencia:'2026-11-01',inicio:'2026-01-01',fim:'2026-12-31'};
 it('permite as 2220 horas confirmadas pelo usuário no formulário e salvamento',()=>{expect(validarApontamentoMaoObra({...entrada,horas:2220})).toBeNull();expect(apontamentoSchema.shape.horas.safeParse(2220).success).toBe(true);});
 it('aceita 220 horas no mês e vigência selecionados',()=>expect(validarApontamentoMaoObra(entrada)).toBeNull());
 it('não limita horas ao antigo teto de 744 e preserva consumo e excedente',()=>{expect(validarApontamentoMaoObra({...entrada,horas:745})).toBeNull();const resumo=resumirMaoObra(c,[{...a[0],horas:2220}]);expect(resumo.horas).toBe(2220);expect(saldosMaoObra(c,[{...m,resumo}],m.competencia)[0].saldo).toBe(-2020);expect(validarAcaoMaoObra('aprovar','aguardando',{'mao_obra.aprovar':true},'Motivo válido',true)).toContain('autorização específica');});
 it('distingue mês incorreto de vigência incorreta',()=>{expect(validarApontamentoMaoObra({...entrada,data:'2026-10-01'})).toContain('mês da competência');expect(validarApontamentoMaoObra({...entrada,inicio:'2026-11-02'})).toContain('vigência');});
 it('identifica seleção ausente e horas inválidas',()=>{expect(validarApontamentoMaoObra({...entrada,postoSelecionado:false})).toContain('código SCO');expect(validarApontamentoMaoObra({...entrada,localSelecionado:false})).toContain('local');for(const horas of [0,-1,NaN,Infinity])expect(validarApontamentoMaoObra({...entrada,horas})).toContain('maiores que zero');});
});

describe('Apontamento por código SCO configurado',()=>{
 const entrada={id:'00000000-0000-4000-8000-000000000001',postoId:'00000000-0000-4000-8000-000000000002',localId:'00000000-0000-4000-8000-000000000003',localNome:'Local',data:'2026-06-01',horas:2220};
 it('salva sem funcionário e mantém horas utilizadas',()=>{const r=apontamentoSchema.parse(entrada);expect(r).toEqual(entrada);expect(resumirMaoObra({...c,postos:[{...c.postos[0],id:entrada.postoId}]},[r]).horas).toBe(2220);});
 it('preserva vínculos de funcionários nos apontamentos legados',()=>{const legado={...entrada,funcionarioId:'00000000-0000-4000-8000-000000000004',funcionarioNome:'Pessoa'};expect(apontamentoSchema.parse(legado)).toEqual(legado);});
 it('seleciona por posto configurado usando código e descrição originais, não função editada',()=>{const posto={...c.postos[0],funcao:'Rótulo editado'};expect(opcoesPostosMaoObra([posto])).toEqual([{id:'p',descricao:'1 — Eletricista',textoBusca:'SINAPI Rótulo editado'}]);expect(opcoesPostosMaoObra([])).toEqual([]);});
 it('não une postos distintos que usam o mesmo código SCO',()=>{const opcoes=opcoesPostosMaoObra([c.postos[0],{...c.postos[0],id:'outro'}]);expect(opcoes.map(o=>o.id)).toEqual(['p','outro']);});
});

describe('Horas decimais e edição de apontamentos',()=>{
 it('aceita vírgula decimal sem perder a parte fracionária',()=>{expect(interpretarHorasMaoObra('555,5')).toBe(555.5);expect(interpretarHorasMaoObra('2.220,75')).toBe(2220.75);expect(interpretarHorasMaoObra('185.25')).toBe(185.25);});
 it('rejeita texto inválido e horas não positivas',()=>{for(const v of ['', '0', '-1', '1,2,3', '12abc', 'Infinity'])expect(Number.isNaN(interpretarHorasMaoObra(v))).toBe(true);});
 it('editar horas recalcula total e valor e mantém os demais dados',()=>{const editado={...a[0],horas:interpretarHorasMaoObra('555,5')};expect(resumirMaoObra(c,[editado]).horas).toBe(555.5);expect(resumirMaoObra(c,[editado]).valor).toBe(6554.9);expect(editado.postoId).toBe(a[0].postoId);expect(editado.localId).toBe(a[0].localId);expect(apontamentoSchema.shape.horas.safeParse(editado.horas).success).toBe(true);});
 it('edição continua exigindo rascunho e permissão',()=>{expect(validarAcaoMaoObra('salvar','aprovada',{'mao_obra.apontar':true},'')).toContain('Reabra');expect(validarAcaoMaoObra('salvar','rascunho',{},'')).toContain('autorização');});
});

describe('Seleção de todas as O.S. no fechamento',()=>{
 const pagina=(p:number,n:number)=>Array.from({length:n},(_,i)=>({id:`p${p}o${i}`}));
 it('seleciona com um clique todas as O.S. das páginas da pesquisa',async()=>{const r=await coletarTodasOsFechamento([] as {id:string}[],async p=>p===0?pagina(0,20):p===1?pagina(1,5):[]);expect(r.adicionadas).toBe(25);expect(r.selecionadas).toHaveLength(25);expect(r.atingiuLimite).toBe(false);});
 it('não repete uma O.S. já selecionada',async()=>{const r=await coletarTodasOsFechamento([{id:'a'},{id:'b'}],async()=>[{id:'a'},{id:'b'},{id:'c'}]);expect(r.adicionadas).toBe(1);expect(r.selecionadas.map(o=>o.id)).toEqual(['a','b','c']);});
 it('para no limite de O.S. do fechamento e avisa',async()=>{const r=await coletarTodasOsFechamento([] as {id:string}[],async p=>pagina(p,20),50);expect(r.selecionadas).toHaveLength(50);expect(r.adicionadas).toBe(50);expect(r.atingiuLimite).toBe(true);});
 it('usa o mesmo limite de O.S. aceito pelo banco',()=>expect(LIMITE_OS_FECHAMENTO).toBe(1000));
});

describe('Período do mês na capa do fechamento',()=>{
 it('traz sempre o primeiro e o último dia do mês da competência',()=>{
  expect(periodoMensalMaoObra('2026-11-01')).toBe('01/11/2026 a 30/11/2026');
  expect(periodoMensalMaoObra('2026-12-01')).toBe('01/12/2026 a 31/12/2026');
  expect(periodoMensalMaoObra('2026-02-01')).toBe('01/02/2026 a 28/02/2026');
 });
 it('reconhece fevereiro de ano bissexto',()=>expect(periodoMensalMaoObra('2028-02-01')).toBe('01/02/2028 a 29/02/2028'));
 it('mantém a competência quando o mês é inválido',()=>expect(periodoMensalMaoObra('2026-13-01')).toBe('2026-13'));
});
