ALTER FUNCTION public.candidato_documento_exige_permissao() SECURITY INVOKER;
ALTER FUNCTION public.candidato_ficha_exige_permissao() SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.candidato_documento_exige_permissao() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.candidato_ficha_exige_permissao() FROM PUBLIC, anon, authenticated;