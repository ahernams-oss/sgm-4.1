ALTER TABLE public.ferramentas_vinculos
  ADD COLUMN IF NOT EXISTS assinado_em timestamptz,
  ADD COLUMN IF NOT EXISTS assinatura_ip text,
  ADD COLUMN IF NOT EXISTS assinatura_dispositivo text,
  ADD COLUMN IF NOT EXISTS assinatura_hash text;

CREATE OR REPLACE FUNCTION public.ferramentas_vinculos_proteger_assinatura()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.assinado_em := NULL;
    NEW.assinatura_ip := NULL;
    NEW.assinatura_dispositivo := NULL;
    NEW.assinatura_hash := NULL;
  ELSE
    NEW.assinado_em := OLD.assinado_em;
    NEW.assinatura_ip := OLD.assinatura_ip;
    NEW.assinatura_dispositivo := OLD.assinatura_dispositivo;
    NEW.assinatura_hash := OLD.assinatura_hash;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ferramentas_vinculos_proteger_assinatura ON public.ferramentas_vinculos;
CREATE TRIGGER trg_ferramentas_vinculos_proteger_assinatura
BEFORE INSERT OR UPDATE ON public.ferramentas_vinculos
FOR EACH ROW EXECUTE FUNCTION public.ferramentas_vinculos_proteger_assinatura();