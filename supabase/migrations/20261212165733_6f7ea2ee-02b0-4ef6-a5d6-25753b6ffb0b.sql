CREATE OR REPLACE FUNCTION public.sgm_reservar_envio_whatsapp(_segundos integer)
RETURNS timestamp with time zone
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _liberado_em timestamp with time zone;
BEGIN
  IF _segundos IS NULL OR _segundos < 12 OR _segundos > 180 THEN
    RAISE EXCEPTION 'O intervalo de WhatsApp deve estar entre 12 e 180 segundos.';
  END IF;

  SELECT c.proximo_envio_em INTO _liberado_em
    FROM public.whatsapp_controle_envio AS c
    WHERE c.id = true
    FOR UPDATE;

  _liberado_em := GREATEST(now(), COALESCE(_liberado_em, now()));

  UPDATE public.whatsapp_controle_envio
    SET proximo_envio_em = _liberado_em + make_interval(secs => _segundos),
        updated_at = now()
    WHERE id = true;

  RETURN _liberado_em;
END;
$$;

REVOKE ALL ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) IS 'Reserva atomicamente o próximo horário de WhatsApp e mantém intervalos globais de 12 a 180 segundos.';