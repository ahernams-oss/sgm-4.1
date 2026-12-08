DO $m$
DECLARE def text; a1 text; a2 text;
BEGIN
 SELECT pg_get_functiondef('sgm_private.mao_obra_executar(uuid,uuid,text,jsonb,integer)'::regprocedure) INTO def;
 a1 := 'NOT EXISTS(SELECT 1 FROM jsonb_array_elements(b.configuracao->''postos'') p WHERE p->>''id''=a->>''postoId'')';
 a2 := 'CROSS JOIN LATERAL jsonb_array_elements(mm.apontamentos) a WHERE mm.bloco_id=b.id AND (mm.id=m.id OR mm.situacao IN (''aprovada'',''fechada'')) AND a->>''postoId''=p->>''id''';
 IF position(a1 IN def)=0 OR position(a2 IN def)=0 THEN RAISE EXCEPTION 'Versão inesperada da função.'; END IF;
 def := replace(def, a1, 'NOT EXISTS(SELECT 1 FROM jsonb_array_elements(b.configuracao->''postos'') pp WHERE pp->>''id''=a->>''postoId'')');
 def := replace(def, 'SELECT coalesce(sum((a->>''horas'')::numeric),0) INTO consumo', 'SELECT coalesce(sum((aa->>''horas'')::numeric),0) INTO consumo');
 def := replace(def, a2, 'CROSS JOIN LATERAL jsonb_array_elements(mm.apontamentos) aa WHERE mm.bloco_id=b.id AND (mm.id=m.id OR mm.situacao IN (''aprovada'',''fechada'')) AND aa->>''postoId''=p->>''id''');
 EXECUTE def;
END $m$;