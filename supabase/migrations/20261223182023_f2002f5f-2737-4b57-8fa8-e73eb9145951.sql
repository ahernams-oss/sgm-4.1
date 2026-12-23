CREATE OR REPLACE FUNCTION public.pode_editar_rp_qualquer_status()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.usuarios u
    join public.cargos c on c.id::text = u.cargo_id
    where u.auth_user_id = auth.uid()
      and u.ativo is distinct from false
      and public.sgm_normaliza_cargo(c.nome) in ('diretor geral lasant', 'coordenador administrativo lasant')
  )
$function$;
REVOKE EXECUTE ON FUNCTION public.pode_editar_rp_qualquer_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_editar_rp_qualquer_status() TO authenticated;