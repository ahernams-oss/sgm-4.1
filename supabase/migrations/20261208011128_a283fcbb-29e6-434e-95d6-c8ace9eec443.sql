DO $migration$
DECLARE atual text; antigo text := '(a->>''horas'')::numeric>744'; novo text := '(a->>''horas'')::numeric::text IN (''NaN'',''Infinity'',''-Infinity'')';
BEGIN
 SELECT pg_get_functiondef('sgm_private.mao_obra_executar(uuid,uuid,text,jsonb,integer)'::regprocedure) INTO atual;
 IF position(antigo IN atual)=0 THEN RAISE EXCEPTION 'Validação de horas esperada não encontrada; nenhuma alteração aplicada.'; END IF;
 EXECUTE replace(atual,antigo,novo);
END;
$migration$;