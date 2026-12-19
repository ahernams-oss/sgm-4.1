CREATE OR REPLACE FUNCTION public.sgm_modulo_exige_perfil(_chave text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT split_part(_chave, '.', 1) IN ('os_mao_obra', 'monitor_tv', 'painel_smart_ssos', 'aprovacao_smart')
    OR left(split_part(_chave, '.', 1), 10) = 'gerencial_'
$function$;