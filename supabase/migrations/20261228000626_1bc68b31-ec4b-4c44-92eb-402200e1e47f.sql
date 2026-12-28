ALTER TABLE public.ferramentas_vinculos
  ADD COLUMN IF NOT EXISTS entrega_assinado_em timestamptz,
  ADD COLUMN IF NOT EXISTS entrega_usuario_id uuid,
  ADD COLUMN IF NOT EXISTS entrega_nome text,
  ADD COLUMN IF NOT EXISTS entrega_cargo text,
  ADD COLUMN IF NOT EXISTS entrega_ip text,
  ADD COLUMN IF NOT EXISTS entrega_hash text;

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
    NEW.entrega_assinado_em := NULL;
    NEW.entrega_usuario_id := NULL;
    NEW.entrega_nome := NULL;
    NEW.entrega_cargo := NULL;
    NEW.entrega_ip := NULL;
    NEW.entrega_hash := NULL;
  ELSE
    NEW.assinado_em := OLD.assinado_em;
    NEW.assinatura_ip := OLD.assinatura_ip;
    NEW.assinatura_dispositivo := OLD.assinatura_dispositivo;
    NEW.assinatura_hash := OLD.assinatura_hash;
    NEW.entrega_assinado_em := OLD.entrega_assinado_em;
    NEW.entrega_usuario_id := OLD.entrega_usuario_id;
    NEW.entrega_nome := OLD.entrega_nome;
    NEW.entrega_cargo := OLD.entrega_cargo;
    NEW.entrega_ip := OLD.entrega_ip;
    NEW.entrega_hash := OLD.entrega_hash;
  END IF;
  RETURN NEW;
END;
$$;