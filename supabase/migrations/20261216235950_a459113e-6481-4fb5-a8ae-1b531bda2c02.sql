DROP POLICY "whatsapp_fila_leitura_logado" ON public.whatsapp_fila;
CREATE POLICY "whatsapp_fila_leitura_logado" ON public.whatsapp_fila
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);