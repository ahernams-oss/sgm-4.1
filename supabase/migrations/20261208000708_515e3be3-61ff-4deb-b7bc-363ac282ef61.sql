CREATE OR REPLACE FUNCTION public.mao_obra_ordens(_cliente uuid,_competencia date,_busca text,_pagina integer) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM (SELECT o.id,o.numero,o.local_descricao,round((SELECT coalesce(sum(coalesce((x->>'valorTotal')::numeric,0)),0) FROM jsonb_array_elements(coalesce(o.materiais,'[]')||coalesce(o.materiais_estoque,'[]')) x)*(1+coalesce(o.bdi,0)/100),2) valor FROM ordens_servico o WHERE mao_obra_permitido('visualizar',_cliente) AND o.cliente_id=_cliente::text AND o.situacao='Faturada' AND coalesce(o.data_faturamento,o.faturado_em::date,o.created_at::date)>=_competencia AND coalesce(o.data_faturamento,o.faturado_em::date,o.created_at::date)<(_competencia+interval '1 month') AND (coalesce(_busca,'')='' OR o.numero::text ILIKE '%'||_busca||'%' OR o.local_descricao ILIKE '%'||_busca||'%') ORDER BY o.numero LIMIT 20 OFFSET greatest(0,_pagina)*20) t $$;
REVOKE ALL ON FUNCTION public.mao_obra_ordens(uuid,date,text,integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.mao_obra_ordens(uuid,date,text,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.mao_obra_validar_medicao() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE b mao_obra_contratos%rowtype; x jsonb; nn text; ln text; arr jsonb:='[]'; BEGIN
 IF NEW.competencia IS NULL OR extract(year FROM NEW.competencia) NOT BETWEEN 2000 AND 2200 OR NEW.situacao NOT IN ('rascunho','aguardando','aprovada','fechada') THEN RAISE EXCEPTION 'Competência ou situação inválida.'; END IF;
 SELECT * INTO b FROM mao_obra_contratos WHERE id=NEW.bloco_id;
 FOR x IN SELECT * FROM jsonb_array_elements(NEW.apontamentos) LOOP
 SELECT f.nome INTO nn FROM funcionarios f WHERE f.id=(x->>'funcionarioId')::uuid AND f.cliente_id=b.cliente_id::text;
 SELECT coalesce(l->>'descricao',l->>'nome','') INTO ln FROM clientes cl CROSS JOIN LATERAL jsonb_array_elements(cl.locais) l WHERE cl.id=b.cliente_id AND l->>'id'=x->>'localId';
 IF nn IS NULL OR ln IS NULL THEN RAISE EXCEPTION 'Funcionário ou local inválido.'; END IF;
 arr:=arr||jsonb_build_array(x||jsonb_build_object('funcionarioNome',nn,'localNome',ln));
 END LOOP;
 NEW.apontamentos:=arr; RETURN NEW;
 END $$;
CREATE TRIGGER mao_obra_medicao_validacao BEFORE INSERT OR UPDATE ON mao_obra_medicoes FOR EACH ROW EXECUTE FUNCTION mao_obra_validar_medicao();
CREATE INDEX mao_obra_os_cliente_mes ON ordens_servico(cliente_id,data_faturamento) WHERE situacao='Faturada';