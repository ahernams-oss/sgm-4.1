ALTER TABLE public.solicitacoes_servicos ADD COLUMN programado boolean NOT NULL DEFAULT false, ADD COLUMN data_inicio_programado date, ADD COLUMN hora_inicio_programado time(0) without time zone;

CREATE FUNCTION public.sgm_validar_programacao_ss() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.programado THEN
    IF NEW.data_inicio_programado IS NULL OR NEW.hora_inicio_programado IS NULL THEN
      RAISE EXCEPTION 'Informe a data e a hora de início para a solicitação programada.' USING ERRCODE = '22023';
    END IF;
    IF NOT isfinite(NEW.data_inicio_programado) OR NEW.data_inicio_programado < DATE '0001-01-01' OR NEW.data_inicio_programado > DATE '9999-12-31' OR NEW.hora_inicio_programado >= TIME '24:00:00' OR EXTRACT(SECOND FROM NEW.hora_inicio_programado) <> 0 THEN
      RAISE EXCEPTION 'Data ou hora de início inválida.' USING ERRCODE = '22023';
    END IF;
  ELSE
    NEW.data_inicio_programado := NULL;
    NEW.hora_inicio_programado := NULL;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sgm_validar_programacao_ss() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_validar_programacao_ss() TO authenticated, service_role;
CREATE TRIGGER trg_validar_programacao_ss BEFORE INSERT OR UPDATE OF programado, data_inicio_programado, hora_inicio_programado ON public.solicitacoes_servicos FOR EACH ROW EXECUTE FUNCTION public.sgm_validar_programacao_ss();

CREATE FUNCTION public.sgm_transportar_programacao_os() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE ss public.solicitacoes_servicos;
BEGIN
  IF NULLIF(NEW.solicitacao_id, '') IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO ss FROM public.solicitacoes_servicos WHERE id::text = NEW.solicitacao_id AND cliente_id = NEW.cliente_id;
  IF FOUND AND ss.programado THEN
    NEW.data_inicio := to_char(ss.data_inicio_programado, 'YYYY-MM-DD');
    NEW.hora_inicio := to_char(ss.hora_inicio_programado, 'HH24:MI');
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sgm_transportar_programacao_os() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_transportar_programacao_os() TO authenticated, service_role;
CREATE TRIGGER trg_transportar_programacao_os BEFORE INSERT ON public.ordens_servico FOR EACH ROW EXECUTE FUNCTION public.sgm_transportar_programacao_os();