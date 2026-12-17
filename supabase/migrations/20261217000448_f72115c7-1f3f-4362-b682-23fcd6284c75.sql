DROP POLICY "whatsapp_fila_leitura_logado" ON public.whatsapp_fila;
CREATE POLICY "whatsapp_fila_leitura_modulo" ON public.whatsapp_fila
  FOR SELECT TO authenticated
  USING (
    (select public.has_module_prefix('processos_seletivos'))
    OR criado_por = (select public.current_usuario_id())
  );