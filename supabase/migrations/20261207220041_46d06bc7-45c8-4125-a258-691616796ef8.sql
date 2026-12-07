CREATE OR REPLACE FUNCTION public.cesta_validade(_data date, _hoje date) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT CASE WHEN _data IS NULL THEN 'sem_data' WHEN _data < _hoje THEN 'expirado' WHEN _data > _hoje THEN 'fora_do_dia' ELSE 'valido' END $$;
REVOKE EXECUTE ON FUNCTION public.cesta_validade(date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cesta_validade(date,date) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.cesta_validar_data_qr() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
 IF TG_OP = 'UPDATE' AND OLD.retirado_em IS NOT NULL THEN RAISE EXCEPTION 'Cartões já retirados não podem ser renovados.'; END IF;
 IF NEW.data_retirada IS NULL OR NEW.data_retirada < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'Informe uma data de retirada atual ou futura.'; END IF;
 IF TG_OP = 'UPDATE' THEN NEW.codigo := encode(extensions.gen_random_bytes(16), 'hex'); END IF;
 RETURN NEW; END $$;
CREATE TRIGGER cesta_validar_data_qr BEFORE INSERT OR UPDATE OF data_retirada ON public.cestas_natal FOR EACH ROW EXECUTE FUNCTION public.cesta_validar_data_qr();
CREATE POLICY cestas_escopo_cliente ON public.cestas_natal AS RESTRICTIVE FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.funcionarios f WHERE f.id = funcionario_id AND sgm_private.sgm_cliente_permitido(f.cliente_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.funcionarios f WHERE f.id = funcionario_id AND sgm_private.sgm_cliente_permitido(f.cliente_id)));
CREATE OR REPLACE FUNCTION public.registrar_retirada_cesta(_codigo text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE r record; _nome text; _validade text; BEGIN
 IF auth.uid() IS NULL OR NOT public.has_module('funcionarios') THEN RETURN jsonb_build_object('status','sem_permissao'); END IF;
 SELECT c.*, f.nome AS func_nome, f.cliente_id INTO r FROM public.cestas_natal c JOIN public.funcionarios f ON f.id = c.funcionario_id WHERE c.codigo = _codigo FOR UPDATE OF c;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','invalido'); END IF;
 IF NOT sgm_private.sgm_cliente_permitido(r.cliente_id) THEN RETURN jsonb_build_object('status','sem_permissao'); END IF;
 IF r.retirado_em IS NOT NULL THEN RETURN jsonb_build_object('status','ja_retirada','nome',r.func_nome,'controle',r.controle,'retirado_em',r.retirado_em,'entregue_por',r.entregue_por_nome); END IF;
 _validade := public.cesta_validade(r.data_retirada, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
 IF _validade <> 'valido' THEN RETURN jsonb_build_object('status',_validade,'data_retirada',r.data_retirada); END IF;
 SELECT nome INTO _nome FROM public.usuarios WHERE id = public.current_usuario_id();
 UPDATE public.cestas_natal SET retirado_em = now(), entregue_por = auth.uid(), entregue_por_nome = _nome WHERE id = r.id;
 RETURN jsonb_build_object('status','ok','nome',r.func_nome,'controle',r.controle,'retirado_em',now(),'entregue_por',_nome); END $$;
REVOKE EXECUTE ON FUNCTION public.registrar_retirada_cesta(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_retirada_cesta(text) TO authenticated, service_role;