ALTER TABLE public.plano_manutencao_atividades
  ADD COLUMN IF NOT EXISTS os_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS os_numero integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.plano_manutencao_atividades.os_id IS 'Ordem de Serviço Preventiva em aberto gerada para o ciclo atual da atividade; limpa quando a execução é registrada.';