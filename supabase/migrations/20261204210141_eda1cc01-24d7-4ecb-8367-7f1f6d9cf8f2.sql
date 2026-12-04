DROP POLICY IF EXISTS "cestas_delete" ON public.cestas_natal;
CREATE POLICY "cestas_delete" ON public.cestas_natal FOR DELETE TO authenticated
USING (public.has_module('funcionarios') AND (retirado_em IS NULL OR public.is_diretor_geral()));