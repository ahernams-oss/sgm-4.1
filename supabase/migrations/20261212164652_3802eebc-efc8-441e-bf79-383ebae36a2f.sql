DROP FUNCTION public.sgm_aguardar_envio_whatsapp(integer);

CREATE TABLE public.whatsapp_controle_envio (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  proximo_envio_em timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.whatsapp_controle_envio TO service_role;

ALTER TABLE public.whatsapp_controle_envio ENABLE ROW LEVEL SECURITY;

INSERT INTO public.whatsapp_controle_envio (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.sgm_reservar_envio_whatsapp(_segundos integer)
RETURNS timestamp with time zone
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _liberado_em timestamp with time zone;
BEGIN
  IF _segundos IS NULL OR _segundos < 12 OR _segundos > 40 THEN
    RAISE EXCEPTION 'O intervalo de WhatsApp deve estar entre 12 e 40 segundos.';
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

COMMENT ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) IS 'Reserva atomicamente o próximo horário de WhatsApp e mantém intervalos globais de 12 a 40 segundos.';