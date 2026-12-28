CREATE OR REPLACE FUNCTION public.cotacao_bloquear_requisicao_agrupada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _itens jsonb;
  _total int;
  _agrupados int;
BEGIN
  SELECT r.itens INTO _itens FROM public.requisicoes_compras r WHERE r.id::text = NEW.requisicao_id;
  IF _itens IS NULL OR jsonb_typeof(_itens) <> 'array' THEN
    RETURN NEW;
  END IF;
  SELECT count(*), count(*) FILTER (WHERE coalesce(i->>'agrupadoEm', '') <> '')
    INTO _total, _agrupados
    FROM jsonb_array_elements(_itens) i;
  IF _total > 0 AND _agrupados = _total THEN
    RAISE EXCEPTION 'Esta requisição foi agrupada em outra requisição pela Inteligência de Compras. A cotação deve ser feita pela requisição agrupada.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.cotacao_bloquear_requisicao_agrupada() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS cotacao_bloquear_requisicao_agrupada ON public.cotacoes_compras;
CREATE TRIGGER cotacao_bloquear_requisicao_agrupada
BEFORE INSERT ON public.cotacoes_compras
FOR EACH ROW EXECUTE FUNCTION public.cotacao_bloquear_requisicao_agrupada();