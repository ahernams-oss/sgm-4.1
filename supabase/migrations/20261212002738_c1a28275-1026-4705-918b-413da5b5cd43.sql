CREATE OR REPLACE FUNCTION public.sgm_proteger_ressalva_os()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  IF NEW.ressalva_aprovacao IS DISTINCT FROM OLD.ressalva_aprovacao
     AND NOT COALESCE(public.is_diretor_geral(), false) THEN
    RAISE EXCEPTION 'Somente o Diretor Geral Lasant pode editar a Ressalva da Aprovação.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER trg_proteger_ressalva_os
BEFORE UPDATE OF ressalva_aprovacao ON public.ordens_servico
FOR EACH ROW EXECUTE FUNCTION public.sgm_proteger_ressalva_os();