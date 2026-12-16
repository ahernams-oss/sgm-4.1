-- Numeração de cotações, ordens de compra e medições de serviço passa a ser atribuída pelo banco,
-- considerando todos os registros (o navegador só enxerga os clientes liberados ao usuário).
CREATE OR REPLACE FUNCTION public.set_next_cotacao_compras_numero()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.numero IS NULL OR NEW.numero <= 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('cotacao_compras_numero'));
    SELECT COALESCE(MAX(numero), 0) + 1 INTO NEW.numero FROM public.cotacoes_compras;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_next_pedido_compra_numero()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.numero IS NULL OR NEW.numero <= 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('pedido_compra_numero'));
    SELECT COALESCE(MAX(numero), 0) + 1 INTO NEW.numero FROM public.pedidos_compra;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_next_medicao_servico_numero()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.numero IS NULL OR NEW.numero <= 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('medicao_servico_numero'));
    SELECT COALESCE(MAX(numero), 0) + 1 INTO NEW.numero FROM public.medicoes_servicos;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_next_cotacao_compras_numero(),
  public.set_next_pedido_compra_numero(), public.set_next_medicao_servico_numero()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_set_next_cotacao_compras_numero ON public.cotacoes_compras;
CREATE TRIGGER trg_set_next_cotacao_compras_numero BEFORE INSERT ON public.cotacoes_compras
FOR EACH ROW EXECUTE FUNCTION public.set_next_cotacao_compras_numero();

DROP TRIGGER IF EXISTS trg_set_next_pedido_compra_numero ON public.pedidos_compra;
CREATE TRIGGER trg_set_next_pedido_compra_numero BEFORE INSERT ON public.pedidos_compra
FOR EACH ROW EXECUTE FUNCTION public.set_next_pedido_compra_numero();

DROP TRIGGER IF EXISTS trg_set_next_medicao_servico_numero ON public.medicoes_servicos;
CREATE TRIGGER trg_set_next_medicao_servico_numero BEFORE INSERT ON public.medicoes_servicos
FOR EACH ROW EXECUTE FUNCTION public.set_next_medicao_servico_numero();