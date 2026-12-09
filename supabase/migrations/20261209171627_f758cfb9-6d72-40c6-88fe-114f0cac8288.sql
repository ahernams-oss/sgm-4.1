CREATE OR REPLACE FUNCTION sgm_private.mao_obra_copiar(_cliente uuid, _contrato uuid, _origem date, _destino date, _revisao integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.mao_obra_contratos%rowtype; m public.mao_obra_medicoes%rowtype; a jsonb; arr jsonb := '[]'::jsonb; ultimo integer; dia integer; r jsonb; motivo text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.mao_obra_permitido('visualizar',_cliente) OR NOT public.mao_obra_permitido('apontar',_cliente) THEN RAISE EXCEPTION 'Você não possui autorização para copiar medições deste cliente.' USING ERRCODE='42501'; END IF;
 IF _cliente IS NULL OR _contrato IS NULL OR _origem IS NULL OR _destino IS NULL OR _revisao IS NULL OR _revisao<0 OR _origem<>date_trunc('month',_origem)::date OR _destino<>date_trunc('month',_destino)::date OR extract(year FROM _destino) NOT BETWEEN 2000 AND 2200 THEN RAISE EXCEPTION 'Informe competências válidas.'; END IF;
 IF _origem=_destino THEN RAISE EXCEPTION 'Escolha um mês diferente da medição original.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('mao_obra:'||_cliente::text,0));
 SELECT * INTO b FROM public.mao_obra_contratos WHERE cliente_id=_cliente AND contrato_id=_contrato FOR UPDATE;
 IF b.id IS NULL THEN RAISE EXCEPTION 'Configure a mão de obra primeiro.'; END IF;
 SELECT * INTO m FROM public.mao_obra_medicoes WHERE bloco_id=b.id AND competencia=_origem FOR UPDATE;
 IF m.id IS NULL OR jsonb_array_length(m.apontamentos)=0 THEN RAISE EXCEPTION 'A medição original precisa estar salva e conter apontamentos.'; END IF;
 IF m.revisao<>_revisao THEN RAISE EXCEPTION 'Medição alterada por outro usuário. Atualize a tela antes de copiar.'; END IF;
 IF EXISTS(SELECT 1 FROM public.mao_obra_medicoes WHERE bloco_id=b.id AND competencia=_destino) THEN RAISE EXCEPTION 'Já existe uma medição no mês de destino. Nenhuma medição foi substituída.'; END IF;
 ultimo:=extract(day FROM (_destino+interval '1 month - 1 day'))::integer;
 FOR a IN SELECT value FROM jsonb_array_elements(m.apontamentos) LOOP
  dia:=least(extract(day FROM (a->>'data')::date)::integer,ultimo);
  arr:=arr||jsonb_build_array(a||jsonb_build_object('id',gen_random_uuid(),'data',to_char(_destino+(dia-1),'YYYY-MM-DD')));
 END LOOP;
 motivo:='Cópia da medição de '||to_char(_origem,'MM/YYYY')||' para '||to_char(_destino,'MM/YYYY')||'.';
 r:=public.mao_obra_executar(_cliente,_contrato,'salvar',jsonb_build_object('competencia',_destino,'apontamentos',arr,'justificativa',motivo),0);
 r:=public.mao_obra_executar(_cliente,_contrato,'enviar',jsonb_build_object('competencia',_destino,'justificativa',motivo),(r->>'revisao')::integer);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION sgm_private.mao_obra_copiar(uuid,uuid,date,date,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sgm_private.mao_obra_copiar(uuid,uuid,date,date,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.mao_obra_copiar(_cliente uuid, _contrato uuid, _origem date, _destino date, _revisao integer)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT sgm_private.mao_obra_copiar(_cliente,_contrato,_origem,_destino,_revisao) $$;
REVOKE ALL ON FUNCTION public.mao_obra_copiar(uuid,uuid,date,date,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mao_obra_copiar(uuid,uuid,date,date,integer) TO authenticated;