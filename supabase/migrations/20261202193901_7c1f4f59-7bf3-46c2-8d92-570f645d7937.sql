CREATE OR REPLACE FUNCTION public.pmoc_duplicar_plano(_plano_id uuid, _titulo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  origem public.pmoc_planos;
  copia public.pmoc_planos;
  total integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_module('pmoc.criar') THEN
    RAISE EXCEPTION 'Você não possui permissão para duplicar planos PMOC.' USING ERRCODE = '42501';
  END IF;
  IF _titulo IS NULL OR length(btrim(_titulo)) = 0 OR length(btrim(_titulo)) > 200 THEN
    RAISE EXCEPTION 'Informe um título de até 200 caracteres para a cópia.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO origem FROM public.pmoc_planos WHERE id = _plano_id FOR SHARE;
  IF NOT FOUND OR NOT sgm_private.sgm_cliente_permitido(origem.cliente_id) THEN
    RAISE EXCEPTION 'Plano não encontrado ou sem acesso ao cliente.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.pmoc_planos (
    titulo, descricao, cliente_id, cliente_nome, unidade, contrato, edificio,
    ambiente_critico, vigencia_inicio, vigencia_fim, revisao, status,
    responsavel_tecnico_id, responsavel_tecnico_nome, observacoes,
    documentos_anexos, historico_revisoes, procedimentos_falha, contingencia
  ) VALUES (
    btrim(_titulo), origem.descricao, origem.cliente_id, origem.cliente_nome,
    origem.unidade, origem.contrato, origem.edificio, origem.ambiente_critico,
    origem.vigencia_inicio, origem.vigencia_fim, 1, origem.status,
    origem.responsavel_tecnico_id, origem.responsavel_tecnico_nome, origem.observacoes,
    '[]'::jsonb, '[]'::jsonb, origem.procedimentos_falha, origem.contingencia
  ) RETURNING * INTO copia;
  INSERT INTO public.pmoc_atividades (
    plano_id, equipamento_id, equipamento_nome, descricao, tipo, periodicidade,
    checklist_id, checklist_titulo, parametros_tecnicos, procedimento_falha,
    prioridade, duracao_estimada, materiais_previstos, ativa, ultima_execucao, proxima_execucao
  ) SELECT
    copia.id::text, equipamento_id, equipamento_nome, descricao, tipo, periodicidade,
    checklist_id, checklist_titulo, parametros_tecnicos, procedimento_falha,
    prioridade, duracao_estimada, materiais_previstos, ativa, NULL, proxima_execucao
  FROM public.pmoc_atividades WHERE plano_id = origem.id::text;
  GET DIAGNOSTICS total = ROW_COUNT;
  RETURN jsonb_build_object('plano', to_jsonb(copia), 'atividadesCopiadas', total);
END;
$$;
REVOKE ALL ON FUNCTION public.pmoc_duplicar_plano(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pmoc_duplicar_plano(uuid, text) TO authenticated;