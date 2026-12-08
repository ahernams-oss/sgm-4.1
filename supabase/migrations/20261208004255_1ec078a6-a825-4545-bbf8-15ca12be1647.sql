-- Mão de obra fixa: permitir editar o total de horas de cada posto.
-- O total informado (horasTotal) passa a valer sobre a multiplicação quantidade x horas,
-- inclusive nas checagens de saldo e de aprovação de horas excedentes.

CREATE OR REPLACE FUNCTION public.mao_obra_resumo(_config jsonb, _apontamentos jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ WITH postos AS (SELECT p, coalesce((p->>'horasTotal')::numeric,(p->>'quantidade')::numeric*(p->>'horas')::numeric) contratadas FROM jsonb_array_elements(_config->'postos') p), linhas AS (SELECT p->>'id' id,p->>'funcao' funcao,contratadas,coalesce((SELECT sum((a->>'horas')::numeric) FROM jsonb_array_elements(_apontamentos) a WHERE a->>'postoId'=p->>'id'),0) utilizadas,(p->>'valorHora')::numeric valor_hora FROM postos), totais AS (SELECT coalesce(sum(utilizadas),0) horas,coalesce(sum(round(utilizadas*valor_hora*(1+(_config->>'bdi')::numeric/100),2)),0) valor, coalesce(jsonb_agg(jsonb_build_object('id',id,'funcao',funcao,'contratadas',contratadas,'utilizadas',utilizadas,'valor',round(utilizadas*valor_hora*(1+(_config->>'bdi')::numeric/100),2))),'[]') postos FROM linhas) SELECT jsonb_build_object('horas',horas,'valor',CASE WHEN _config->>'modalidade'='fixa' THEN round((_config->>'parcela')::numeric*(1+(_config->>'bdi')::numeric/100),2) ELSE valor END,'postos',postos) FROM totais;
$function$;

CREATE OR REPLACE FUNCTION public.mao_obra_saldos(_bloco uuid, _competencia date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ SELECT coalesce(jsonb_agg(jsonb_build_object('id',p->>'id','funcao',p->>'funcao','contratadas',coalesce((p->>'horasTotal')::numeric,(p->>'quantidade')::numeric*(p->>'horas')::numeric),'mes',v.mes,'acumuladas',v.acumuladas,'saldo',coalesce((p->>'horasTotal')::numeric,(p->>'quantidade')::numeric*(p->>'horas')::numeric)-CASE WHEN b.configuracao->>'baseHoras'='mensal' THEN v.mes ELSE v.acumuladas END)),'[]') FROM mao_obra_contratos b CROSS JOIN LATERAL jsonb_array_elements(b.configuracao->'postos') p CROSS JOIN LATERAL (SELECT coalesce(sum((a->>'horas')::numeric) FILTER(WHERE m.competencia=_competencia),0) mes,coalesce(sum((a->>'horas')::numeric),0) acumuladas FROM mao_obra_medicoes m CROSS JOIN LATERAL jsonb_array_elements(m.apontamentos) a WHERE m.bloco_id=b.id AND m.situacao IN ('aprovada','fechada') AND a->>'postoId'=p->>'id') v WHERE b.id=_bloco;
$function$;

CREATE OR REPLACE FUNCTION public.mao_obra_executar(_cliente uuid, _contrato uuid, _acao text, _dados jsonb, _revisao integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ DECLARE c jsonb; x jsonb; BEGIN
 IF _cliente IS NULL OR _contrato IS NULL OR _revisao IS NULL OR _revisao<0 OR _dados IS NULL OR jsonb_typeof(_dados)<>'object' THEN RAISE EXCEPTION 'Dados inválidos.'; END IF;
 IF _acao='configurar' THEN
  c:=_dados->'configuracao';
  IF c IS NULL OR NOT c ?& ARRAY['modalidade','baseHoras','mes','ano','bdi','parcela','postos'] OR c->>'bdi' IS NULL OR c->>'parcela' IS NULL OR c->>'mes' IS NULL OR c->>'ano' IS NULL THEN RAISE EXCEPTION 'Preencha a configuração.'; END IF;
  IF jsonb_typeof(c->'postos')<>'array' THEN RAISE EXCEPTION 'Postos inválidos.'; END IF;
  FOR x IN SELECT * FROM jsonb_array_elements(c->'postos') LOOP
   IF NOT x ?& ARRAY['id','catalogoId','funcao','quantidade','horas','valorHora'] OR x->>'id' IS NULL OR x->>'catalogoId' IS NULL OR x->>'quantidade' IS NULL OR x->>'horas' IS NULL OR x->>'valorHora' IS NULL THEN RAISE EXCEPTION 'Preencha todos os dados do posto.'; END IF;
   IF jsonb_exists(x,'horasTotal') AND (x->>'horasTotal' IS NULL OR x->>'horasTotal' !~ '^[0-9]+(\.[0-9]{1,4})?$' OR (x->>'horasTotal')::numeric<=0) THEN RAISE EXCEPTION 'Total de horas inválido.'; END IF;
   PERFORM (x->>'id')::uuid;
  END LOOP;
 ELSE
  IF coalesce(_dados->>'competencia','')='' THEN RAISE EXCEPTION 'Informe a competência.'; END IF;
  IF _acao='salvar' THEN
   IF jsonb_typeof(_dados->'apontamentos') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Apontamentos inválidos.'; END IF;
   FOR x IN SELECT * FROM jsonb_array_elements(_dados->'apontamentos') LOOP
    IF NOT x ?& ARRAY['id','funcionarioId','postoId','localId','data','horas'] OR x->>'id' IS NULL OR x->>'funcionarioId' IS NULL OR x->>'postoId' IS NULL OR x->>'localId' IS NULL OR x->>'data' IS NULL OR x->>'horas' IS NULL THEN RAISE EXCEPTION 'Preencha todos os dados do apontamento.'; END IF;
    PERFORM (x->>'id')::uuid; PERFORM (x->>'postoId')::uuid; PERFORM (x->>'localId')::uuid;
   END LOOP;
  END IF;
 END IF;
 RETURN sgm_private.mao_obra_executar(_cliente,_contrato,_acao,_dados,_revisao);
END $function$;

CREATE OR REPLACE FUNCTION sgm_private.mao_obra_executar(_cliente uuid, _contrato uuid, _acao text, _dados jsonb, _revisao integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE b mao_obra_contratos%rowtype; m mao_obra_medicoes%rowtype; c jsonb; p jsonb; a jsonb; r jsonb; consumo numeric; limite numeric; excede boolean:=false; motivo text:=btrim(coalesce(_dados->>'justificativa','')); permissao text; nome text; ct jsonb; preco numeric; menor numeric; n integer; versao integer; os jsonb:='[]'; os_total numeric:=0; oid uuid; o ordens_servico%rowtype; total_itens numeric; competencia date;
BEGIN
 permissao:=CASE _acao WHEN 'configurar' THEN 'configurar' WHEN 'salvar' THEN 'apontar' WHEN 'enviar' THEN 'apontar' WHEN 'aprovar' THEN 'aprovar' WHEN 'reabrir' THEN 'reabrir' WHEN 'fechar' THEN 'fechar' ELSE NULL END;
 IF permissao IS NULL OR NOT mao_obra_permitido('visualizar',_cliente) OR NOT mao_obra_permitido(permissao,_cliente) THEN RAISE EXCEPTION 'Você não possui autorização para esta ação ou cliente.'; END IF;
 SELECT x INTO ct FROM clientes cl CROSS JOIN LATERAL jsonb_array_elements(cl.contratos) x WHERE cl.id=_cliente AND cl.tipo='Cliente' AND x->>'id'=_contrato::text;
 IF ct IS NULL THEN RAISE EXCEPTION 'Contrato não encontrado.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('mao_obra:'||_cliente::text,0));
 SELECT * INTO b FROM mao_obra_contratos WHERE cliente_id=_cliente AND contrato_id=_contrato FOR UPDATE;
 SELECT coalesce(u.nome,'Usuário') INTO nome FROM usuarios u WHERE u.auth_user_id=auth.uid();
 IF _acao='configurar' THEN
  IF b.id IS NOT NULL AND b.revisao<>_revisao THEN RAISE EXCEPTION 'Dados alterados por outro usuário. Atualize a tela.'; END IF;
  IF b.id IS NOT NULL AND EXISTS(SELECT 1 FROM mao_obra_medicoes WHERE bloco_id=b.id) THEN RAISE EXCEPTION 'Configuração preservada após criar medições. Não altere a base do histórico.'; END IF;
  c:=_dados->'configuracao';
  IF c->>'modalidade' NOT IN ('horas','fixa') OR c->>'baseHoras' NOT IN ('mensal','vigencia') OR c->>'modalidade' IS NULL OR c->>'baseHoras' IS NULL OR (c->>'bdi')::numeric>100 OR (c->>'parcela')::numeric<0 OR (c->>'mes')::integer NOT BETWEEN 1 AND 12 OR (c->>'ano')::integer NOT BETWEEN 2000 AND 2200 OR jsonb_typeof(c->'postos')<>'array' OR jsonb_array_length(c->'postos') NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Configuração inválida.'; END IF;
  IF (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(c->'postos') x)<>jsonb_array_length(c->'postos') THEN RAISE EXCEPTION 'Postos duplicados.'; END IF;
  FOR p IN SELECT * FROM jsonb_array_elements(c->'postos') LOOP
   IF coalesce(p->>'funcao','')='' OR (p->>'quantidade')::numeric<=0 OR (p->>'quantidade')::numeric<>trunc((p->>'quantidade')::numeric) OR (p->>'horas')::numeric<=0 THEN RAISE EXCEPTION 'Informe função, quantidade de postos e horas positivas.'; END IF;
   IF jsonb_exists(p,'horasTotal') AND (p->>'horasTotal' !~ '^[0-9]+(\.[0-9]{1,4})?$' OR (p->>'horasTotal')::numeric<=0) THEN RAISE EXCEPTION 'Total de horas inválido.'; END IF;
   SELECT s.tipo INTO motivo FROM scos s WHERE s.id=(p->>'catalogoId')::uuid AND lower(btrim(s.unidade)) IN ('h','hora','horas');
   IF NOT FOUND THEN RAISE EXCEPTION 'Selecione um item de mão de obra com unidade hora no catálogo.'; END IF;
   SELECT min(i.valor),max(i.valor) INTO menor,preco FROM i0_items i JOIN scos s ON s.cod_sco=i.cod_sco WHERE s.id=(p->>'catalogoId')::uuid AND i.mes=(c->>'mes')::integer AND i.ano=(c->>'ano')::integer;
   IF preco IS NULL OR preco<0 OR menor<>preco THEN RAISE EXCEPTION 'Preço I0 ausente ou ambíguo na referência selecionada.'; END IF;
   IF (p->>'valorHora')::numeric<>preco THEN RAISE EXCEPTION 'Preço mudou. Pesquise novamente o item.'; END IF;
   SELECT jsonb_build_object('codigo',s.cod_sco,'descricao',s.descricao_sco,'tabela',s.tipo) INTO r FROM scos s WHERE s.id=(p->>'catalogoId')::uuid;
   c:=jsonb_set(c,ARRAY['postos'],(SELECT jsonb_agg(CASE WHEN x->>'id'=p->>'id' THEN x||r ELSE x END) FROM jsonb_array_elements(c->'postos') x));
  END LOOP;
  IF b.id IS NULL THEN INSERT INTO mao_obra_contratos(cliente_id,contrato_id,configuracao) VALUES(_cliente,_contrato,c) RETURNING * INTO b;
  ELSE UPDATE mao_obra_contratos SET configuracao=c,revisao=revisao+1 WHERE id=b.id RETURNING * INTO b; END IF;
  INSERT INTO mao_obra_historico(bloco_id,acao,usuario_id,usuario_nome,snapshot) VALUES(b.id,_acao,auth.uid(),nome,to_jsonb(b));
  RETURN to_jsonb(b);
 END IF;
 IF b.id IS NULL THEN RAISE EXCEPTION 'Configure a mão de obra primeiro.'; END IF;
 competencia:=(_dados->>'competencia')::date;
 IF competencia<>date_trunc('month',competencia)::date OR (coalesce(ct->>'dataInicio','')<>'' AND competencia<date_trunc('month',(ct->>'dataInicio')::date)::date) OR (coalesce(ct->>'dataFim','')<>'' AND competencia>date_trunc('month',(ct->>'dataFim')::date)::date) THEN RAISE EXCEPTION 'Competência fora da vigência do contrato.'; END IF;
 SELECT * INTO m FROM mao_obra_medicoes WHERE bloco_id=b.id AND mao_obra_medicoes.competencia=(_dados->>'competencia')::date FOR UPDATE;
 IF m.id IS NOT NULL AND m.revisao<>_revisao THEN RAISE EXCEPTION 'Medição alterada por outro usuário. Atualize a tela.'; END IF;
 IF _acao='salvar' THEN
  IF m.id IS NOT NULL AND m.situacao<>'rascunho' THEN RAISE EXCEPTION 'Reabra a medição antes de editar.'; END IF;
  IF jsonb_typeof(_dados->'apontamentos')<>'array' OR jsonb_array_length(_dados->'apontamentos')>1000 THEN RAISE EXCEPTION 'Apontamentos inválidos ou acima de 1.000 por mês.'; END IF;
  IF (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(_dados->'apontamentos') x)<>jsonb_array_length(_dados->'apontamentos') THEN RAISE EXCEPTION 'Apontamentos duplicados.'; END IF;
  FOR a IN SELECT * FROM jsonb_array_elements(_dados->'apontamentos') LOOP
   IF (a->>'horas')::numeric<=0 OR (a->>'horas')::numeric>744 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(b.configuracao->'postos') p WHERE p->>'id'=a->>'postoId') THEN RAISE EXCEPTION 'Posto ou horas inválidos.'; END IF;
   IF NOT EXISTS(SELECT 1 FROM funcionarios f WHERE f.id=(a->>'funcionarioId')::uuid AND f.cliente_id=_cliente::text) THEN RAISE EXCEPTION 'Funcionário não pertence ao cliente.'; END IF;
   IF date_trunc('month',(a->>'data')::date)::date<>competencia OR (coalesce(ct->>'dataInicio','')<>'' AND (a->>'data')::date<(ct->>'dataInicio')::date) OR (coalesce(ct->>'dataFim','')<>'' AND (a->>'data')::date>(ct->>'dataFim')::date) THEN RAISE EXCEPTION 'Data do apontamento fora do mês ou da vigência.'; END IF;
   IF NOT EXISTS(SELECT 1 FROM clientes cl CROSS JOIN LATERAL jsonb_array_elements(cl.locais) l WHERE cl.id=_cliente AND l->>'id'=a->>'localId') THEN RAISE EXCEPTION 'Local não pertence ao cliente.'; END IF;
  END LOOP;
  r:=mao_obra_resumo(b.configuracao,_dados->'apontamentos');
  IF m.id IS NULL THEN INSERT INTO mao_obra_medicoes(bloco_id,competencia,apontamentos,resumo) VALUES(b.id,competencia,_dados->'apontamentos',r) RETURNING * INTO m;
  ELSE UPDATE mao_obra_medicoes SET apontamentos=_dados->'apontamentos',resumo=r,revisao=revisao+1 WHERE id=m.id RETURNING * INTO m; END IF;
 ELSE
  IF m.id IS NULL THEN RAISE EXCEPTION 'Salve a medição primeiro.'; END IF;
  IF _acao='enviar' THEN
   IF m.situacao<>'rascunho' OR jsonb_array_length(m.apontamentos)=0 THEN RAISE EXCEPTION 'Informe ao menos um apontamento antes de enviar.'; END IF;
   UPDATE mao_obra_medicoes SET situacao='aguardando',revisao=revisao+1 WHERE id=m.id RETURNING * INTO m;
  ELSIF _acao='aprovar' THEN
   IF m.situacao<>'aguardando' THEN RAISE EXCEPTION 'Somente medições aguardando podem ser aprovadas.'; END IF;
   FOR p IN SELECT * FROM jsonb_array_elements(b.configuracao->'postos') LOOP
    limite:=coalesce((p->>'horasTotal')::numeric,(p->>'quantidade')::numeric*(p->>'horas')::numeric);
    SELECT coalesce(sum((a->>'horas')::numeric),0) INTO consumo FROM mao_obra_medicoes mm CROSS JOIN LATERAL jsonb_array_elements(mm.apontamentos) a WHERE mm.bloco_id=b.id AND (mm.id=m.id OR mm.situacao IN ('aprovada','fechada')) AND a->>'postoId'=p->>'id' AND (b.configuracao->>'baseHoras'='vigencia' OR mm.competencia=m.competencia);
    IF consumo>limite THEN excede:=true; END IF;
   END LOOP;
   IF excede AND (NOT mao_obra_permitido('excedentes',_cliente) OR length(motivo)<5) THEN RAISE EXCEPTION 'Horas excedentes exigem permissão específica e justificativa de ao menos 5 caracteres.'; END IF;
   UPDATE mao_obra_medicoes SET situacao='aprovada',resumo=mao_obra_resumo(b.configuracao,apontamentos),revisao=revisao+1 WHERE id=m.id RETURNING * INTO m;
  ELSIF _acao='reabrir' THEN
   IF m.situacao NOT IN ('aprovada','fechada','aguardando') OR length(motivo)<5 THEN RAISE EXCEPTION 'Reabertura exige medição enviada ou aprovada e justificativa de ao menos 5 caracteres.'; END IF;
   IF m.situacao='fechada' AND NOT mao_obra_permitido('reabrir_fechamento',_cliente) THEN RAISE EXCEPTION 'Reabrir fechamento exige autorização específica.'; END IF;
   UPDATE mao_obra_medicoes SET situacao='rascunho',revisao=revisao+1 WHERE id=m.id RETURNING * INTO m;
  ELSIF _acao='fechar' THEN
   IF m.situacao<>'aprovada' THEN RAISE EXCEPTION 'Somente medição aprovada entra no fechamento.'; END IF;
   IF jsonb_typeof(_dados->'osIds')<>'array' OR jsonb_array_length(_dados->'osIds')>1000 THEN RAISE EXCEPTION 'Seleção de O.S. inválida.'; END IF;
   IF (SELECT count(DISTINCT x) FROM jsonb_array_elements_text(_dados->'osIds') x)<>jsonb_array_length(_dados->'osIds') THEN RAISE EXCEPTION 'O.S. duplicada.'; END IF;
   FOR oid IN SELECT value::uuid FROM jsonb_array_elements_text(_dados->'osIds') LOOP
    SELECT * INTO o FROM ordens_servico WHERE id=oid FOR SHARE;
    IF o.id IS NULL OR o.cliente_id<>_cliente::text OR o.situacao<>'Faturada' OR to_char(coalesce(o.data_faturamento,o.faturado_em::date,o.created_at::date),'YYYY-MM')<>to_char(m.competencia,'YYYY-MM') THEN RAISE EXCEPTION 'Selecione somente O.S. faturadas do cliente e mês.'; END IF;
    IF EXISTS(SELECT 1 FROM mao_obra_medicoes mm JOIN LATERAL (SELECT h.snapshot FROM mao_obra_historico h WHERE h.medicao_id=mm.id AND h.acao='fechar' ORDER BY h.versao DESC LIMIT 1) h ON true WHERE mm.situacao='fechada' AND mm.id<>m.id AND h.snapshot->'osIds' ? oid::text) THEN RAISE EXCEPTION 'Uma O.S. selecionada já está em outro fechamento ativo.'; END IF;
    SELECT coalesce(sum(coalesce((x->>'valorTotal')::numeric,0)),0) INTO total_itens FROM jsonb_array_elements(coalesce(o.materiais,'[]')||coalesce(o.materiais_estoque,'[]')) x;
    total_itens:=round(total_itens*(1+coalesce(o.bdi,0)/100),2); os_total:=os_total+total_itens;
    os:=os||jsonb_build_array(jsonb_build_object('id',o.id,'numero',o.numero,'local',o.local_descricao,'valor',total_itens));
   END LOOP;
   SELECT coalesce(max(h.versao),0)+1 INTO versao FROM mao_obra_historico h WHERE h.medicao_id=m.id AND h.acao='fechar';
   r:=jsonb_build_object('saldos',public.mao_obra_saldos(b.id,m.competencia),'configuracao',b.configuracao,'medicao',to_jsonb(m),'osIds',_dados->'osIds','ordens',os,'valorMaoObra',m.resumo->'valor','valorOs',os_total,'total',(m.resumo->>'valor')::numeric+os_total);
   INSERT INTO mao_obra_historico(bloco_id,medicao_id,acao,justificativa,usuario_id,usuario_nome,versao,snapshot) VALUES(b.id,m.id,'fechar',motivo,auth.uid(),nome,versao,r);
   UPDATE mao_obra_medicoes SET situacao='fechada',revisao=revisao+1 WHERE id=m.id RETURNING * INTO m;
   RETURN to_jsonb(m);
  END IF;
 END IF;
 INSERT INTO mao_obra_historico(bloco_id,medicao_id,acao,justificativa,usuario_id,usuario_nome,snapshot) VALUES(b.id,m.id,_acao,motivo,auth.uid(),nome,jsonb_build_object('medicao',to_jsonb(m),'configuracao',b.configuracao,'excedente',excede));
 RETURN to_jsonb(m);
END $function$;