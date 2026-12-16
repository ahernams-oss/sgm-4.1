CREATE OR REPLACE FUNCTION public.sgm_tomar_vez_whatsapp(_segundos integer)
RETURNS timestamp with time zone
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _livre_em timestamp with time zone;
  _agora timestamp with time zone := clock_timestamp();
BEGIN
  IF _segundos IS NULL OR _segundos < 12 OR _segundos > 180 THEN
    RAISE EXCEPTION 'O intervalo de WhatsApp deve estar entre 12 e 180 segundos.';
  END IF;

  SELECT c.proximo_envio_em INTO _livre_em
    FROM public.whatsapp_controle_envio AS c
    WHERE c.id = true
    FOR UPDATE;

  _agora := clock_timestamp();
  IF _livre_em IS NOT NULL AND _livre_em > _agora THEN
    RETURN _livre_em;
  END IF;

  UPDATE public.whatsapp_controle_envio
    SET proximo_envio_em = _agora + make_interval(secs => _segundos),
        updated_at = _agora
    WHERE id = true;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.sgm_tomar_vez_whatsapp(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sgm_tomar_vez_whatsapp(integer) TO service_role;

COMMENT ON FUNCTION public.sgm_tomar_vez_whatsapp(integer) IS 'Toma a vez de envio de WhatsApp somente na hora do envio: devolve NULL quando liberado (e bloqueia o próximo por 12 a 180 s) ou o horário em que a fila libera. Não acumula reservas abandonadas.';