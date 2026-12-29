ALTER TABLE public.plano_manutencao_atividades
  ADD COLUMN IF NOT EXISTS itens jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.plano_manutencao_execucoes
  ADD COLUMN IF NOT EXISTS itens jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS bdi numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_itens numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_total numeric NOT NULL DEFAULT 0;