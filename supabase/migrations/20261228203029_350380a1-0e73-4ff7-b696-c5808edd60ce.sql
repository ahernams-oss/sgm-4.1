CREATE OR REPLACE FUNCTION public.candidato_documento_exige_permissao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Chamadas do servidor (sem sessão de usuário) já foram conferidas na função do portal.
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (NEW.status IS DISTINCT FROM OLD.status OR NEW.observacao IS DISTINCT FROM OLD.observacao)
     AND NOT public.sgm_tem_permissao('processos_seletivos.aprovar_documentos') THEN
    RAISE EXCEPTION 'Seu perfil permite apenas visualizar e baixar os documentos do candidato.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.candidato_ficha_exige_permissao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (NEW.status IS DISTINCT FROM OLD.status OR NEW.observacoes_rh IS DISTINCT FROM OLD.observacoes_rh)
     AND NOT public.sgm_tem_permissao('processos_seletivos.aprovar_documentos') THEN
    RAISE EXCEPTION 'Seu perfil permite apenas visualizar e baixar os documentos do candidato.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS candidato_documento_exige_permissao ON public.portal_documentos_candidato;
CREATE TRIGGER candidato_documento_exige_permissao BEFORE UPDATE ON public.portal_documentos_candidato
  FOR EACH ROW EXECUTE FUNCTION public.candidato_documento_exige_permissao();

DROP TRIGGER IF EXISTS candidato_ficha_exige_permissao ON public.portal_ficha_admissao;
CREATE TRIGGER candidato_ficha_exige_permissao BEFORE UPDATE ON public.portal_ficha_admissao
  FOR EACH ROW EXECUTE FUNCTION public.candidato_ficha_exige_permissao();