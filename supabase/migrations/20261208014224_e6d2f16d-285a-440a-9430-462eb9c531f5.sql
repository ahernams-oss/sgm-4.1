DO $migration$
DECLARE def text; antigo text; novo text;
BEGIN
 SELECT pg_get_functiondef('public.mao_obra_executar(uuid,uuid,text,jsonb,integer)'::regprocedure) INTO def;
 antigo := 'ARRAY[''id'',''funcionarioId'',''postoId'',''localId'',''data'',''horas'']';
 novo := 'ARRAY[''id'',''postoId'',''localId'',''data'',''horas'']';
 IF position(antigo IN def)=0 THEN RAISE EXCEPTION 'Validação pública não corresponde à versão esperada.'; END IF;
 def := replace(def, antigo, novo);
 def := replace(def, ' OR x->>''funcionarioId'' IS NULL', '');
 EXECUTE def;
 SELECT pg_get_functiondef('sgm_private.mao_obra_executar(uuid,uuid,text,jsonb,integer)'::regprocedure) INTO def;
 antigo := 'IF NOT EXISTS(SELECT 1 FROM funcionarios f WHERE f.id=(a->>''funcionarioId'')::uuid AND f.cliente_id=_cliente::text) THEN';
 novo := 'IF nullif(a->>''funcionarioId'','''') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM funcionarios f WHERE f.id=(a->>''funcionarioId'')::uuid AND f.cliente_id=_cliente::text) THEN';
 IF position(antigo IN def)=0 THEN RAISE EXCEPTION 'Validação interna não corresponde à versão esperada.'; END IF;
 EXECUTE replace(def, antigo, novo);
END $migration$;

CREATE OR REPLACE FUNCTION public.mao_obra_validar_medicao()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE b mao_obra_contratos%rowtype; x jsonb; nn text; ln text; arr jsonb:='[]';
BEGIN
 IF NEW.competencia IS NULL OR extract(year FROM NEW.competencia) NOT BETWEEN 2000 AND 2200 OR NEW.situacao NOT IN ('rascunho','aguardando','aprovada','fechada') THEN RAISE EXCEPTION 'Competência ou situação inválida.'; END IF;
 SELECT * INTO b FROM mao_obra_contratos WHERE id=NEW.bloco_id;
 FOR x IN SELECT * FROM jsonb_array_elements(NEW.apontamentos) LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(b.configuracao->'postos') p WHERE p->>'id'=x->>'postoId') THEN RAISE EXCEPTION 'Selecione um código SCO da configuração de postos deste contrato.'; END IF;
  SELECT coalesce(l->>'descricao',l->>'nome','') INTO ln FROM clientes cl CROSS JOIN LATERAL jsonb_array_elements(cl.locais) l WHERE cl.id=b.cliente_id AND l->>'id'=x->>'localId';
  IF ln IS NULL THEN RAISE EXCEPTION 'Local inválido.'; END IF;
  IF nullif(x->>'funcionarioId','') IS NOT NULL THEN
   SELECT f.nome INTO nn FROM funcionarios f WHERE f.id=(x->>'funcionarioId')::uuid AND f.cliente_id=b.cliente_id::text;
   IF nn IS NULL THEN RAISE EXCEPTION 'Funcionário não pertence ao cliente.'; END IF;
   x:=x||jsonb_build_object('funcionarioNome',nn);
  ELSE
   x:=x-'funcionarioId'-'funcionarioNome';
  END IF;
  arr:=arr||jsonb_build_array(x||jsonb_build_object('localNome',ln));
 END LOOP;
 NEW.apontamentos:=arr; RETURN NEW;
END $function$;