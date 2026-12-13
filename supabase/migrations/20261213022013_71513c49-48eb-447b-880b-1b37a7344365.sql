CREATE TABLE public.cestas_natal_portal (cartao_id uuid PRIMARY KEY REFERENCES public.cestas_natal(id) ON DELETE CASCADE, enviado_em timestamptz NOT NULL DEFAULT now(), enviado_por uuid NOT NULL DEFAULT auth.uid());
GRANT SELECT, INSERT ON public.cestas_natal_portal TO authenticated;
GRANT ALL ON public.cestas_natal_portal TO service_role;
ALTER TABLE public.cestas_natal_portal ENABLE ROW LEVEL SECURITY;
CREATE POLICY cestas_portal_ler ON public.cestas_natal_portal FOR SELECT TO authenticated USING (public.has_module('campanhas') AND EXISTS (SELECT 1 FROM public.cestas_natal c WHERE c.id = cartao_id));
CREATE POLICY cestas_portal_enviar ON public.cestas_natal_portal FOR INSERT TO authenticated WITH CHECK (enviado_por = auth.uid() AND public.has_module('campanhas') AND EXISTS (SELECT 1 FROM public.cestas_natal c WHERE c.id = cartao_id));
CREATE OR REPLACE FUNCTION public.sgm_enviar_cartoes_portal(_cartao_ids uuid[]) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE total integer; acessiveis integer;
BEGIN
IF auth.uid() IS NULL OR NOT public.has_module('campanhas') THEN RAISE EXCEPTION 'Sem permissão para enviar cartões ao portal.'; END IF;
SELECT count(DISTINCT x) INTO total FROM unnest(_cartao_ids) x;
IF total < 1 OR total > 1000 OR array_position(_cartao_ids, NULL) IS NOT NULL THEN RAISE EXCEPTION 'Selecione entre 1 e 1000 cartões.'; END IF;
SELECT count(*) INTO acessiveis FROM public.cestas_natal WHERE id = ANY(_cartao_ids);
IF acessiveis <> total THEN RAISE EXCEPTION 'Cartão não encontrado ou sem acesso ao cliente.'; END IF;
INSERT INTO public.cestas_natal_portal(cartao_id) SELECT id FROM public.cestas_natal WHERE id = ANY(_cartao_ids) ON CONFLICT (cartao_id) DO NOTHING;
RETURN total;
END $$;
REVOKE ALL ON FUNCTION public.sgm_enviar_cartoes_portal(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_enviar_cartoes_portal(uuid[]) TO authenticated;