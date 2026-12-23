ALTER TABLE public.cotacoes_compras
  ADD COLUMN IF NOT EXISTS aprovado_por text,
  ADD COLUMN IF NOT EXISTS aprovado_em timestamptz;

CREATE OR REPLACE FUNCTION public.cotacao_registrar_aprovador()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _nome text;
BEGIN
  -- O aprovador nunca vem da tela: com sessão de usuário, o valor informado é ignorado.
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.aprovado_por := OLD.aprovado_por; NEW.aprovado_em := OLD.aprovado_em;
    ELSE
      NEW.aprovado_por := NULL; NEW.aprovado_em := NULL;
    END IF;
  END IF;

  IF NEW.status = 'Revisão de Confirmação' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    SELECT u.nome INTO _nome FROM public.usuarios u WHERE u.auth_user_id = auth.uid() LIMIT 1;
    IF _nome IS NOT NULL THEN
      NEW.aprovado_por := _nome; NEW.aprovado_em := now();
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.status IN ('Em Andamento', 'Aguardando Aprovação') AND OLD.status IS DISTINCT FROM NEW.status THEN
    NEW.aprovado_por := NULL; NEW.aprovado_em := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.cotacao_registrar_aprovador() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_cotacao_registrar_aprovador ON public.cotacoes_compras;
CREATE TRIGGER trg_cotacao_registrar_aprovador
  BEFORE INSERT OR UPDATE ON public.cotacoes_compras
  FOR EACH ROW EXECUTE FUNCTION public.cotacao_registrar_aprovador();