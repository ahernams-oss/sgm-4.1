REVOKE EXECUTE ON FUNCTION public.sgm_reservar_envio_whatsapp(integer) FROM authenticated;

CREATE POLICY whatsapp_controle_envio_sem_acesso_usuario
ON public.whatsapp_controle_envio
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);