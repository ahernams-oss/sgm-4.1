CREATE OR REPLACE FUNCTION public.is_acesso_total()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.usuarios u
    join public.cargos c on c.id::text = u.cargo_id
    where u.auth_user_id = auth.uid()
      and u.ativo is distinct from false
      and public.sgm_cargo_acesso_total(c.nome)
  )
$function$;

DROP POLICY IF EXISTS boletins_medicao_auth ON public.boletins_medicao;
CREATE POLICY boletins_medicao_modulo ON public.boletins_medicao FOR ALL TO authenticated
  USING (public.has_module_prefix('medicoes')) WITH CHECK (public.has_module_prefix('medicoes'));

DROP POLICY IF EXISTS boletim_assinaturas_auth ON public.boletim_assinaturas;
CREATE POLICY boletim_assinaturas_modulo ON public.boletim_assinaturas FOR ALL TO authenticated
  USING (public.has_module_prefix('medicoes')) WITH CHECK (public.has_module_prefix('medicoes'));

DROP POLICY IF EXISTS app_acesso_fin_fluxo_ajustes ON public.fin_fluxo_ajustes;
CREATE POLICY fin_fluxo_ajustes_modulo ON public.fin_fluxo_ajustes FOR ALL TO authenticated
  USING (public.has_module_prefix('financeiro.fluxo_caixa')) WITH CHECK (public.has_module_prefix('financeiro.fluxo_caixa'));