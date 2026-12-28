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
    -- Termo assinado: o conteúdo assinado (funcionário, ferramentas e data) não muda mais.
    IF (OLD.assinado_em IS NOT NULL OR OLD.entrega_assinado_em IS NOT NULL) AND (
      NEW.funcionario_id IS DISTINCT FROM OLD.funcionario_id
      OR NEW.funcionario_nome IS DISTINCT FROM OLD.funcionario_nome
      OR NEW.ferramenta_id IS DISTINCT FROM OLD.ferramenta_id
      OR to_jsonb(NEW.ferramentas_ids) IS DISTINCT FROM to_jsonb(OLD.ferramentas_ids)
      OR to_jsonb(NEW.ferramentas_descricoes) IS DISTINCT FROM to_jsonb(OLD.ferramentas_descricoes)
      OR NEW.data_vinculo IS DISTINCT FROM OLD.data_vinculo
    ) THEN
      RAISE EXCEPTION 'Este termo já foi assinado e não pode mais ser editado.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;