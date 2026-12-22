CREATE TABLE public.pmoc_grupos_manutencao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL CHECK (length(btrim(nome)) > 0),
  descricao text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pmoc_grupos_manutencao_nome_unico ON public.pmoc_grupos_manutencao (lower(btrim(nome)));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pmoc_grupos_manutencao TO authenticated;
GRANT ALL ON public.pmoc_grupos_manutencao TO service_role;

ALTER TABLE public.pmoc_grupos_manutencao ENABLE ROW LEVEL SECURITY;

CREATE POLICY pmoc_grupos_leitura ON public.pmoc_grupos_manutencao FOR SELECT TO authenticated
  USING (public.has_module_prefix('pmoc'));
CREATE POLICY pmoc_grupos_inclusao ON public.pmoc_grupos_manutencao FOR INSERT TO authenticated
  WITH CHECK (public.has_module_prefix('pmoc'));
CREATE POLICY pmoc_grupos_alteracao ON public.pmoc_grupos_manutencao FOR UPDATE TO authenticated
  USING (public.has_module_prefix('pmoc')) WITH CHECK (public.has_module_prefix('pmoc'));
CREATE POLICY pmoc_grupos_exclusao ON public.pmoc_grupos_manutencao FOR DELETE TO authenticated
  USING (public.sgm_tem_permissao('pmoc.excluir'));

CREATE TRIGGER pmoc_grupos_manutencao_updated_at BEFORE UPDATE ON public.pmoc_grupos_manutencao
  FOR EACH ROW EXECUTE FUNCTION public.pmoc_set_updated_at();

ALTER TABLE public.pmoc_biblioteca_rotinas
  ADD COLUMN grupo_id uuid REFERENCES public.pmoc_grupos_manutencao(id) ON DELETE SET NULL;
CREATE INDEX pmoc_biblioteca_rotinas_grupo_idx ON public.pmoc_biblioteca_rotinas (grupo_id);