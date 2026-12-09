ALTER TABLE public.cestas_natal ADD COLUMN hora_retirada time without time zone;
COMMENT ON COLUMN public.cestas_natal.hora_retirada IS 'Horário informativo de retirada do kit em Brasília; validade do QR permanece por dia.';
CREATE OR REPLACE FUNCTION public.cesta_validar_hora_retirada() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
IF NEW.hora_retirada IS NOT NULL AND NEW.hora_retirada >= time '24:00:00' THEN RAISE EXCEPTION 'Informe um horário entre 00:00 e 23:59.'; END IF;
IF TG_OP = 'UPDATE' AND OLD.retirado_em IS NOT NULL AND NEW.hora_retirada IS DISTINCT FROM OLD.hora_retirada THEN RAISE EXCEPTION 'Cartões já retirados não podem ter o horário alterado.'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER cesta_validar_hora_retirada BEFORE INSERT OR UPDATE OF hora_retirada ON public.cestas_natal FOR EACH ROW EXECUTE FUNCTION public.cesta_validar_hora_retirada();