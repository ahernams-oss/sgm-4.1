CREATE OR REPLACE FUNCTION public.sgm_validar_criacao_ss()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.sgm_tem_permissao('solicitacao_servicos.criar') THEN
    RAISE EXCEPTION 'Seu perfil não permite abrir SS.' USING ERRCODE = '42501';
  END IF;
  IF btrim(coalesce(NEW.local_id, '')) = '' THEN
    RAISE EXCEPTION 'Informe o Local para abrir a solicitação.' USING ERRCODE = '23514';
  END IF;
  IF btrim(coalesce(NEW.pavimento_id, '')) = '' THEN
    RAISE EXCEPTION 'Informe o Pavimento para abrir a solicitação.' USING ERRCODE = '23514';
  END IF;
  IF btrim(coalesce(NEW.setor_id, '')) = '' THEN
    RAISE EXCEPTION 'Informe o Setor para abrir a solicitação.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $function$;