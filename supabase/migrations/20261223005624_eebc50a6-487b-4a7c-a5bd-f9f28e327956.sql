CREATE TABLE public.funcionarios_recadastramento (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  titulo text NOT NULL,
  prazo date,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','encerrada')),
  aberta_por text,
  aberta_em timestamptz NOT NULL DEFAULT now(),
  encerrada_por text,
  encerrada_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX funcionarios_recadastramento_uma_aberta ON public.funcionarios_recadastramento ((true)) WHERE status = 'aberta';

CREATE TABLE public.funcionarios_recadastramento_envios (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campanha_id uuid NOT NULL REFERENCES public.funcionarios_recadastramento(id) ON DELETE CASCADE,
  funcionario_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('em_andamento','concluido')),
  concluido_em timestamptz,
  reaberto_por text,
  reaberto_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campanha_id, funcionario_id)
);
CREATE INDEX idx_recad_envios_funcionario ON public.funcionarios_recadastramento_envios (funcionario_id);

CREATE TABLE public.funcionarios_recadastramento_documentos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campanha_id uuid NOT NULL REFERENCES public.funcionarios_recadastramento(id) ON DELETE CASCADE,
  funcionario_id uuid NOT NULL,
  tipo_documento text NOT NULL,
  arquivo_path text NOT NULL,
  arquivo_nome text NOT NULL,
  arquivo_tipo text NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aprovado','recusado')),
  observacao text,
  revisado_por text,
  revisado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_recad_docs_campanha_func ON public.funcionarios_recadastramento_documentos (campanha_id, funcionario_id);
CREATE INDEX idx_recad_docs_funcionario ON public.funcionarios_recadastramento_documentos (funcionario_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.funcionarios_recadastramento TO authenticated;
GRANT SELECT, UPDATE ON public.funcionarios_recadastramento_envios TO authenticated;
GRANT SELECT, UPDATE ON public.funcionarios_recadastramento_documentos TO authenticated;
GRANT ALL ON public.funcionarios_recadastramento, public.funcionarios_recadastramento_envios, public.funcionarios_recadastramento_documentos TO service_role;

ALTER TABLE public.funcionarios_recadastramento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funcionarios_recadastramento_envios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funcionarios_recadastramento_documentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recad_campanha_leitura" ON public.funcionarios_recadastramento
  FOR SELECT TO authenticated USING (public.has_module_prefix('funcionarios'));
CREATE POLICY "recad_campanha_abrir" ON public.funcionarios_recadastramento
  FOR INSERT TO authenticated WITH CHECK (public.sgm_tem_permissao('funcionarios.recadastramento'));
CREATE POLICY "recad_campanha_encerrar" ON public.funcionarios_recadastramento
  FOR UPDATE TO authenticated
  USING (public.sgm_tem_permissao('funcionarios.recadastramento'))
  WITH CHECK (public.sgm_tem_permissao('funcionarios.recadastramento'));

CREATE POLICY "recad_envios_leitura" ON public.funcionarios_recadastramento_envios
  FOR SELECT TO authenticated USING (public.has_module_prefix('funcionarios'));
CREATE POLICY "recad_envios_reabrir" ON public.funcionarios_recadastramento_envios
  FOR UPDATE TO authenticated
  USING (public.sgm_tem_permissao('funcionarios.recadastramento'))
  WITH CHECK (public.sgm_tem_permissao('funcionarios.recadastramento'));
CREATE POLICY "sgm_funcionario_escopo" ON public.funcionarios_recadastramento_envios
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (sgm_private.sgm_funcionario_permitido(funcionario_id::text))
  WITH CHECK (sgm_private.sgm_funcionario_permitido(funcionario_id::text));

CREATE POLICY "recad_docs_leitura" ON public.funcionarios_recadastramento_documentos
  FOR SELECT TO authenticated USING (public.has_module_prefix('funcionarios'));
CREATE POLICY "recad_docs_conferir" ON public.funcionarios_recadastramento_documentos
  FOR UPDATE TO authenticated
  USING (public.sgm_tem_permissao('funcionarios.editar'))
  WITH CHECK (public.sgm_tem_permissao('funcionarios.editar'));
CREATE POLICY "sgm_funcionario_escopo" ON public.funcionarios_recadastramento_documentos
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (sgm_private.sgm_funcionario_permitido(funcionario_id::text))
  WITH CHECK (sgm_private.sgm_funcionario_permitido(funcionario_id::text));

-- Conferência: o usuário do SGM só muda a situação e a observação; recusar reabre o envio do funcionário.
CREATE OR REPLACE FUNCTION public.recad_documento_conferir() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NEW.campanha_id IS DISTINCT FROM OLD.campanha_id OR NEW.funcionario_id IS DISTINCT FROM OLD.funcionario_id
       OR NEW.tipo_documento IS DISTINCT FROM OLD.tipo_documento OR NEW.arquivo_path IS DISTINCT FROM OLD.arquivo_path
       OR NEW.arquivo_nome IS DISTINCT FROM OLD.arquivo_nome OR NEW.arquivo_tipo IS DISTINCT FROM OLD.arquivo_tipo
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Somente a situação e a observação do documento podem ser alteradas.';
    END IF;
    IF NEW.status = 'recusado' AND coalesce(btrim(NEW.observacao), '') = '' THEN
      RAISE EXCEPTION 'Informe o motivo da recusa.';
    END IF;
    NEW.revisado_em := now();
  END IF;
  IF NEW.status = 'recusado' AND OLD.status IS DISTINCT FROM 'recusado' THEN
    UPDATE public.funcionarios_recadastramento_envios
       SET status = 'em_andamento', concluido_em = NULL, updated_at = now()
     WHERE campanha_id = NEW.campanha_id AND funcionario_id = NEW.funcionario_id;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.recad_documento_conferir() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER recad_documento_conferir BEFORE UPDATE ON public.funcionarios_recadastramento_documentos
  FOR EACH ROW EXECUTE FUNCTION public.recad_documento_conferir();

-- Campanha encerrada não volta a ser aberta nem muda de título ou prazo.
CREATE OR REPLACE FUNCTION public.recad_campanha_proteger() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status = 'encerrada' THEN
    RAISE EXCEPTION 'Recadastramento encerrado não pode ser alterado. Abra um novo.';
  END IF;
  IF NEW.status = 'encerrada' THEN NEW.encerrada_em := now(); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER recad_campanha_proteger BEFORE UPDATE ON public.funcionarios_recadastramento
  FOR EACH ROW EXECUTE FUNCTION public.recad_campanha_proteger();

-- Resumo por funcionário, com os direitos de quem consulta (respeita os clientes liberados).
CREATE OR REPLACE FUNCTION public.recad_resumo(_campanha uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH d AS (
    SELECT funcionario_id, count(*) total,
           count(*) FILTER (WHERE status = 'pendente') pendentes,
           count(*) FILTER (WHERE status = 'aprovado') aprovados,
           count(*) FILTER (WHERE status = 'recusado') recusados
      FROM public.funcionarios_recadastramento_documentos WHERE campanha_id = _campanha GROUP BY funcionario_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'funcionario_id', e.funcionario_id, 'status', e.status, 'concluido_em', e.concluido_em,
    'total', coalesce(d.total, 0), 'pendentes', coalesce(d.pendentes, 0),
    'aprovados', coalesce(d.aprovados, 0), 'recusados', coalesce(d.recusados, 0))), '[]'::jsonb)
    FROM public.funcionarios_recadastramento_envios e
    LEFT JOIN d ON d.funcionario_id = e.funcionario_id
   WHERE e.campanha_id = _campanha
$$;
REVOKE EXECUTE ON FUNCTION public.recad_resumo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recad_resumo(uuid) TO authenticated, service_role;

CREATE POLICY "recad_arquivo_leitura" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'funcionarios-recadastramento'
    AND public.has_module_prefix('funcionarios')
    AND sgm_private.sgm_funcionario_permitido((storage.foldername(name))[1])
  );