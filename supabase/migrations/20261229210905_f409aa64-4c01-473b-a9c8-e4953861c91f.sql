ALTER TABLE public.plano_manutencao_atividades
  ADD COLUMN IF NOT EXISTS local_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS local_descricao text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS setores jsonb NOT NULL DEFAULT '[]'::jsonb;