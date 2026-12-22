CREATE TABLE public.funcionarios_certificados (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  funcionario_id uuid NOT NULL,
  titulo text NOT NULL,
  instituicao text,
  carga_horaria text,
  data_conclusao date,
  arquivo_path text NOT NULL,
  arquivo_nome text NOT NULL,
  arquivo_tipo text NOT NULL,
  enviado_por text NOT NULL DEFAULT 'funcionario',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_func_certificados_funcionario ON public.funcionarios_certificados (funcionario_id, created_at DESC);

GRANT SELECT ON public.funcionarios_certificados TO authenticated;
GRANT ALL ON public.funcionarios_certificados TO service_role;
ALTER TABLE public.funcionarios_certificados ENABLE ROW LEVEL SECURITY;

CREATE POLICY "func_certificados_leitura_modulo" ON public.funcionarios_certificados
  FOR SELECT TO authenticated
  USING (public.has_module_prefix('funcionarios'));
CREATE POLICY "sgm_funcionario_escopo" ON public.funcionarios_certificados
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (sgm_private.sgm_funcionario_permitido(funcionario_id::text))
  WITH CHECK (sgm_private.sgm_funcionario_permitido(funcionario_id::text));

CREATE POLICY "func_certificados_arquivo_leitura" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'funcionarios-certificados'
    AND public.has_module_prefix('funcionarios')
    AND sgm_private.sgm_funcionario_permitido((storage.foldername(name))[1])
  );