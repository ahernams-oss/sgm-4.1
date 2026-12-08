ALTER FUNCTION public.mao_obra_permitido(text,uuid) SET SCHEMA sgm_private;
CREATE FUNCTION public.mao_obra_permitido(_acao text,_cliente uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT sgm_private.mao_obra_permitido(_acao,_cliente); $$;
REVOKE ALL ON FUNCTION public.mao_obra_permitido(text,uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.mao_obra_permitido(text,uuid) TO authenticated,service_role;
ALTER FUNCTION public.mao_obra_executar(uuid,uuid,text,jsonb,integer) SET SCHEMA sgm_private;
CREATE FUNCTION public.mao_obra_executar(_cliente uuid,_contrato uuid,_acao text,_dados jsonb,_revisao integer) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE c jsonb; x jsonb; BEGIN
 IF _cliente IS NULL OR _contrato IS NULL OR _revisao IS NULL OR _revisao<0 OR _dados IS NULL OR jsonb_typeof(_dados)<>'object' THEN RAISE EXCEPTION 'Dados inválidos.'; END IF;
 IF _acao='configurar' THEN
 c:=_dados->'configuracao';
 IF c IS NULL OR NOT c ?& ARRAY['modalidade','baseHoras','mes','ano','bdi','parcela','postos'] OR c->>'bdi' IS NULL OR c->>'parcela' IS NULL OR c->>'mes' IS NULL OR c->>'ano' IS NULL THEN RAISE EXCEPTION 'Preencha a configuração.'; END IF;
 IF jsonb_typeof(c->'postos')<>'array' THEN RAISE EXCEPTION 'Postos inválidos.'; END IF;
 FOR x IN SELECT * FROM jsonb_array_elements(c->'postos') LOOP
 IF NOT x ?& ARRAY['id','catalogoId','funcao','quantidade','horas','valorHora'] OR x->>'id' IS NULL OR x->>'catalogoId' IS NULL OR x->>'quantidade' IS NULL OR x->>'horas' IS NULL OR x->>'valorHora' IS NULL THEN RAISE EXCEPTION 'Preencha todos os dados do posto.'; END IF;
 PERFORM (x->>'id')::uuid; END LOOP;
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
 END $$;
REVOKE ALL ON FUNCTION public.mao_obra_executar(uuid,uuid,text,jsonb,integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.mao_obra_executar(uuid,uuid,text,jsonb,integer) TO authenticated;