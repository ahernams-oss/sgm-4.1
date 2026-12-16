ALTER TABLE public.cotacoes_compras ADD COLUMN IF NOT EXISTS retorno_solicitacao jsonb;

CREATE OR REPLACE FUNCTION public.sgm_guarda_retorno_cotacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'Revisão de Confirmação' AND NEW.status = 'Aguardando Aprovação' THEN
      IF auth.uid() IS NOT NULL AND NOT public.sgm_tem_permissao('cotacoes.status.retornar_aprovacao') THEN
        RAISE EXCEPTION 'Você não possui permissão para retornar a cotação para Aguardando Aprovação.' USING ERRCODE = '42501';
      END IF;
      IF EXISTS (SELECT 1 FROM public.pedidos_compra p WHERE p.cotacao_id = NEW.id::text) THEN
        RAISE EXCEPTION 'Esta cotação já possui ordem de compra emitida e não pode retornar para aprovação.' USING ERRCODE = '42501';
      END IF;
    END IF;
    -- Qualquer mudança de status encerra a solicitação de retorno pendente.
    NEW.retorno_solicitacao := NULL;
  END IF;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.sgm_guarda_retorno_cotacao() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guarda_retorno_cotacao ON public.cotacoes_compras;
CREATE TRIGGER trg_guarda_retorno_cotacao
BEFORE UPDATE ON public.cotacoes_compras
FOR EACH ROW EXECUTE FUNCTION public.sgm_guarda_retorno_cotacao();