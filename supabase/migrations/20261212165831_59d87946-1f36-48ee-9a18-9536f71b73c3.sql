REVOKE EXECUTE ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) TO service_role;

COMMENT ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) IS 'Reserva atomicamente o próximo horário de WhatsApp e mantém intervalos globais de 12 a 180 segundos. Uso exclusivo do serviço interno.';