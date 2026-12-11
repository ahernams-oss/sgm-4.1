DROP POLICY IF EXISTS cestas_select ON public.cestas_natal;
DROP POLICY IF EXISTS cestas_insert ON public.cestas_natal;
DROP POLICY IF EXISTS cestas_update ON public.cestas_natal;
DROP POLICY IF EXISTS cestas_delete ON public.cestas_natal;
CREATE POLICY cestas_select ON public.cestas_natal FOR SELECT TO authenticated USING (public.has_module('campanhas'));
CREATE POLICY cestas_insert ON public.cestas_natal FOR INSERT TO authenticated WITH CHECK (public.has_module('campanhas') AND retirado_em IS NULL);
CREATE POLICY cestas_update ON public.cestas_natal FOR UPDATE TO authenticated USING (public.has_module('campanhas') AND retirado_em IS NULL) WITH CHECK (public.has_module('campanhas') AND retirado_em IS NULL);
CREATE POLICY cestas_delete ON public.cestas_natal FOR DELETE TO authenticated USING (public.has_module('campanhas') AND (retirado_em IS NULL OR public.is_diretor_geral()));
DO $do$ DECLARE d text; BEGIN
  SELECT pg_get_functiondef('public.registrar_retirada_cesta(text)'::regprocedure) INTO d;
  EXECUTE replace(d, 'has_module(''funcionarios'')', 'has_module(''campanhas'')');
END $do$;