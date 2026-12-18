CREATE OR REPLACE FUNCTION public.sgm_orcamento_total_com_bdi(_itens_sco jsonb, _itens_materiais jsonb, _cliente_id text, _valor_total numeric)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  bdi_texto text;
  bdi numeric;
  base numeric;
BEGIN
  SELECT replace(btrim(c.contratos->0->>'bdiMaterial'), ',', '.') INTO bdi_texto
  FROM public.clientes c WHERE c.id::text = _cliente_id;
  IF bdi_texto IS NULL OR bdi_texto !~ '^-?[0-9]+(\.[0-9]+)?$' THEN
    RETURN _valor_total;
  END IF;
  bdi := bdi_texto::numeric;
  SELECT coalesce(sum(round(coalesce(nullif(i->>'valorTotal','')::numeric, 0), 2)), 0) INTO base
  FROM (
    SELECT e AS i FROM jsonb_array_elements(CASE WHEN jsonb_typeof(_itens_sco) = 'array' THEN _itens_sco ELSE '[]'::jsonb END) e
    WHERE coalesce(e->>'eventualId', '') = ''
    UNION ALL
    SELECT m FROM jsonb_array_elements(CASE WHEN jsonb_typeof(_itens_materiais) = 'array' THEN _itens_materiais ELSE '[]'::jsonb END) m
  ) t;
  RETURN coalesce(_valor_total, 0) + round(base * bdi / 100, 2);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.sgm_orcamento_total_com_bdi(jsonb, jsonb, text, numeric) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sgm_validar_aprovacao_orcamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  limite numeric;
  nome_aprovador text;
  valor_aprovacao numeric;
BEGIN
  IF NEW.status IS DISTINCT FROM 'Aprovado' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'Aprovado' AND NEW.valor_total IS NOT DISTINCT FROM OLD.valor_total
      AND NEW.itens_sco IS NOT DISTINCT FROM OLD.itens_sco
      AND NEW.itens_materiais IS NOT DISTINCT FROM OLD.itens_materiais
      AND NEW.aprovado_por IS NOT DISTINCT FROM OLD.aprovado_por
      AND NEW.data_aprovacao IS NOT DISTINCT FROM OLD.data_aprovacao THEN
      RETURN NEW;
    END IF;
  END IF;
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Aprovação bloqueada: usuário não identificado.' USING ERRCODE = '42501';
  END IF;
  SELECT u.limite_aprovacao_os, u.nome INTO limite, nome_aprovador
  FROM public.usuarios u
  WHERE u.auth_user_id = auth.uid() AND u.ativo IS TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Aprovação bloqueada: usuário inativo ou não identificado.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_module('solicitacao_servicos.status.aprovada') THEN
    RAISE EXCEPTION 'Você não possui permissão para aprovar este orçamento.' USING ERRCODE = '42501';
  END IF;
  IF limite IS NULL OR limite <= 0 OR limite::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Você não possui limite de aprovação de Ordens/Solicitações de Serviço.' USING ERRCODE = '42501';
  END IF;
  valor_aprovacao := NEW.valor_total;
  IF valor_aprovacao IS NULL OR valor_aprovacao < 0 OR valor_aprovacao::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Aprovação bloqueada: valor de orçamento inválido.' USING ERRCODE = '42501';
  END IF;
  -- O limite é comparado com o total acrescido do BDI Material do contrato do cliente.
  valor_aprovacao := greatest(valor_aprovacao,
    public.sgm_orcamento_total_com_bdi(NEW.itens_sco, NEW.itens_materiais, NEW.cliente_id, NEW.valor_total));
  IF TG_OP = 'UPDATE' THEN
    valor_aprovacao := greatest(valor_aprovacao, coalesce(OLD.valor_total, 0),
      coalesce(public.sgm_orcamento_total_com_bdi(OLD.itens_sco, OLD.itens_materiais, OLD.cliente_id, OLD.valor_total), 0));
  END IF;
  IF valor_aprovacao > limite THEN
    RAISE EXCEPTION 'Aprovação bloqueada: valor do orçamento excede seu limite de aprovação.' USING ERRCODE = '42501';
  END IF;
  NEW.aprovado_por := nome_aprovador;
  NEW.data_aprovacao := now()::text;
  RETURN NEW;
END;
$function$;