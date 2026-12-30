CREATE TABLE public.sgm_numeracao_anual (
  entidade text NOT NULL,
  ano integer NOT NULL,
  ultimo integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entidade, ano)
);
GRANT ALL ON public.sgm_numeracao_anual TO service_role;
ALTER TABLE public.sgm_numeracao_anual ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.sgm_numeracao_anual IS 'Último número entregue por ano (SS e O.S.). Só anda para frente; atualizado apenas pelos gatilhos de numeração.';

ALTER TABLE public.solicitacoes_servicos ADD COLUMN ano_numero integer;
ALTER TABLE public.ordens_servico ADD COLUMN ano_numero integer;

CREATE UNIQUE INDEX solicitacoes_servicos_numero_ano_uk ON public.solicitacoes_servicos (ano_numero, numero) WHERE ano_numero IS NOT NULL;
CREATE UNIQUE INDEX ordens_servico_numero_ano_uk ON public.ordens_servico (ano_numero, numero) WHERE ano_numero IS NOT NULL;

CREATE OR REPLACE FUNCTION public.sgm_proximo_numero_anual(_entidade text, _ano integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v integer;
BEGIN
  INSERT INTO public.sgm_numeracao_anual AS n (entidade, ano, ultimo)
  VALUES (_entidade, _ano, 1)
  ON CONFLICT (entidade, ano) DO UPDATE SET ultimo = n.ultimo + 1, updated_at = now()
  RETURNING n.ultimo INTO v;
  RETURN v;
END;
$function$;
REVOKE ALL ON FUNCTION public.sgm_proximo_numero_anual(text, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_next_ss_numero()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_year int;
BEGIN
  v_year := EXTRACT(YEAR FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::int;
  IF v_year >= 2027 THEN
    -- A partir de 2027: número sempre dado pelo contador, que nunca volta atrás
    NEW.ano_numero := v_year;
    NEW.numero := public.sgm_proximo_numero_anual('ss', v_year);
    RETURN NEW;
  END IF;
  NEW.ano_numero := NULL;
  IF NEW.numero IS NULL OR NEW.numero = 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('ss_numero_' || v_year));
    SELECT COALESCE(MAX(numero), 0) + 1 INTO NEW.numero
    FROM public.solicitacoes_servicos
    WHERE EXTRACT(YEAR FROM (COALESCE(created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::int = v_year;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_next_os_numero()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_year int;
BEGIN
  v_year := EXTRACT(YEAR FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::int;
  IF v_year >= 2027 THEN
    NEW.ano_numero := v_year;
    NEW.numero := public.sgm_proximo_numero_anual('os', v_year);
    RETURN NEW;
  END IF;
  NEW.ano_numero := NULL;
  IF NEW.numero IS NULL OR NEW.numero = 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('os_numero_' || v_year));
    SELECT COALESCE(MAX(numero), 0) + 1 INTO NEW.numero
    FROM public.ordens_servico
    WHERE EXTRACT(YEAR FROM (COALESCE(created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::int = v_year;
  END IF;
  RETURN NEW;
END;
$function$;

-- Gatilho duplicado: com o contador, chamaria a numeração duas vezes e pularia um número por ordem
DROP TRIGGER IF EXISTS trg_set_os_numero ON public.ordens_servico;

CREATE OR REPLACE FUNCTION public.sgm_numero_anual_imutavel()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.ano_numero IS NOT NULL THEN
    NEW.numero := OLD.numero;
    NEW.ano_numero := OLD.ano_numero;
  ELSE
    NEW.ano_numero := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_numero_anual_imutavel_ss BEFORE UPDATE ON public.solicitacoes_servicos
FOR EACH ROW EXECUTE FUNCTION public.sgm_numero_anual_imutavel();
CREATE TRIGGER trg_numero_anual_imutavel_os BEFORE UPDATE ON public.ordens_servico
FOR EACH ROW EXECUTE FUNCTION public.sgm_numero_anual_imutavel();