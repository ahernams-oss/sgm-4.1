CREATE OR REPLACE FUNCTION public.sgm_aguardar_envio_whatsapp(_segundos integer)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _segundos IS NULL OR _segundos < 12 OR _segundos > 40 THEN
    RAISE EXCEPTION 'O intervalo de WhatsApp deve estar entre 12 e 40 segundos.';
  END IF;

  -- Uma fila compartilhada por todos os módulos e instâncias do servidor.
  PERFORM pg_advisory_xact_lock(72612026);
  PERFORM pg_sleep(_segundos);
END;
$$;

REVOKE ALL ON FUNCTION public.sgm_aguardar_envio_whatsapp(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_aguardar_envio_whatsapp(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.sgm_aguardar_envio_whatsapp(integer) IS 'Serializa os envios de WhatsApp e aguarda de 12 a 40 segundos antes de liberar cada mensagem.';