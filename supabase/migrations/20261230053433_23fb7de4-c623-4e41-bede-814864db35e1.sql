CREATE OR REPLACE FUNCTION public.sgm_orcamento_total_com_bdi(_itens_sco jsonb, _itens_materiais jsonb, _cliente_id text, _valor_total numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  contrato jsonb;
  modelo text;
  bdi_texto text;
  bdi numeric;
  bdi_serv numeric;
  bdi_geral numeric;
  base numeric;
  tabela numeric;
  materiais numeric;
  eventuais numeric;
  total numeric;
  sco jsonb := CASE WHEN jsonb_typeof(_itens_sco) = 'array' THEN _itens_sco ELSE '[]'::jsonb END;
  mat jsonb := CASE WHEN jsonb_typeof(_itens_materiais) = 'array' THEN _itens_materiais ELSE '[]'::jsonb END;
BEGIN
  SELECT (c.contratos::jsonb)->0, btrim(coalesce(m.nome, '')) INTO contrato, modelo
  FROM public.clientes c LEFT JOIN public.os_modelos m ON m.id::text = c.modelo_os_id::text
  WHERE c.id::text = _cliente_id;

  -- Modelo Jardim Botânico: mesma conta da O.S. (desconto/BDI do contrato e, sobre o resultado, o BDI Geral).
  IF modelo = 'Modelo_JardimBotanico' THEN
    bdi_texto := replace(btrim(coalesce(contrato->>'bdi', '')), ',', '.');
    bdi := CASE WHEN bdi_texto ~ '^-?[0-9]+(\.[0-9]+)?$' THEN bdi_texto::numeric ELSE 0 END;
    bdi_texto := replace(btrim(coalesce(contrato->>'bdiServicos', '')), ',', '.');
    bdi_serv := CASE WHEN bdi_texto ~ '^-?[0-9]+(\.[0-9]+)?$' THEN bdi_texto::numeric ELSE bdi END;
    bdi_texto := replace(btrim(coalesce(contrato->>'bdiGeral', '')), ',', '.');
    bdi_geral := CASE WHEN bdi_texto ~ '^-?[0-9]+(\.[0-9]+)?$' THEN bdi_texto::numeric ELSE 0 END;
    SELECT round(coalesce(sum(coalesce(nullif(e->>'valorTotal','')::numeric, 0)) FILTER (WHERE coalesce(e->>'eventualId','') = ''), 0), 2),
           round(coalesce(sum(coalesce(nullif(e->>'valorTotal','')::numeric, 0)) FILTER (WHERE coalesce(e->>'eventualId','') <> ''), 0), 2)
      INTO tabela, eventuais FROM jsonb_array_elements(sco) e;
    SELECT round(coalesce(sum(coalesce(nullif(e->>'valorTotal','')::numeric, 0)), 0), 2) INTO materiais FROM jsonb_array_elements(mat) e;
    total := tabela + round(tabela * bdi / 100, 2) + materiais + round(materiais * bdi / 100, 2)
           + eventuais + round(eventuais * bdi_serv / 100, 2);
    RETURN total + round(total * bdi_geral / 100, 2);
  END IF;

  bdi_texto := replace(btrim(contrato->>'bdiMaterial'), ',', '.');
  IF bdi_texto IS NULL OR bdi_texto !~ '^-?[0-9]+(\.[0-9]+)?$' THEN
    RETURN _valor_total;
  END IF;
  bdi := bdi_texto::numeric;
  SELECT coalesce(sum(round(coalesce(nullif(i->>'valorTotal','')::numeric, 0), 2)), 0) INTO base
  FROM (
    SELECT e AS i FROM jsonb_array_elements(sco) e WHERE coalesce(e->>'eventualId', '') = ''
    UNION ALL
    SELECT m2 FROM jsonb_array_elements(mat) m2
  ) t;
  RETURN coalesce(_valor_total, 0) + round(base * bdi / 100, 2);
END;
$function$;