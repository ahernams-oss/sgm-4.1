CREATE TABLE public.cestas_natal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha text NOT NULL,
  funcionario_id uuid NOT NULL REFERENCES public.funcionarios(id) ON DELETE CASCADE,
  codigo text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(16),'hex'),
  controle integer GENERATED ALWAYS AS IDENTITY,
  data_retirada date,
  retirado_em timestamptz,
  entregue_por uuid,
  entregue_por_nome text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campanha, funcionario_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cestas_natal TO authenticated;
GRANT ALL ON public.cestas_natal TO service_role;
ALTER TABLE public.cestas_natal ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cestas_select" ON public.cestas_natal FOR SELECT TO authenticated USING (public.has_module('funcionarios'));
CREATE POLICY "cestas_insert" ON public.cestas_natal FOR INSERT TO authenticated WITH CHECK (public.has_module('funcionarios') AND retirado_em IS NULL);
CREATE POLICY "cestas_update" ON public.cestas_natal FOR UPDATE TO authenticated USING (public.has_module('funcionarios') AND retirado_em IS NULL) WITH CHECK (public.has_module('funcionarios') AND retirado_em IS NULL);
CREATE POLICY "cestas_delete" ON public.cestas_natal FOR DELETE TO authenticated USING (public.has_module('funcionarios') AND retirado_em IS NULL);

CREATE OR REPLACE FUNCTION public.registrar_retirada_cesta(_codigo text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; _nome text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_module('funcionarios') THEN
    RETURN jsonb_build_object('status','sem_permissao');
  END IF;
  SELECT c.*, f.nome AS func_nome INTO r FROM cestas_natal c JOIN funcionarios f ON f.id = c.funcionario_id WHERE c.codigo = _codigo FOR UPDATE OF c;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','invalido'); END IF;
  IF r.retirado_em IS NOT NULL THEN
    RETURN jsonb_build_object('status','ja_retirada','nome',r.func_nome,'controle',r.controle,'retirado_em',r.retirado_em,'entregue_por',r.entregue_por_nome);
  END IF;
  SELECT nome INTO _nome FROM usuarios WHERE id = public.current_usuario_id();
  UPDATE cestas_natal SET retirado_em = now(), entregue_por = auth.uid(), entregue_por_nome = _nome WHERE id = r.id;
  RETURN jsonb_build_object('status','ok','nome',r.func_nome,'controle',r.controle,'retirado_em',now(),'entregue_por',_nome);
END $$;
REVOKE EXECUTE ON FUNCTION public.registrar_retirada_cesta(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.registrar_retirada_cesta(text) TO authenticated;