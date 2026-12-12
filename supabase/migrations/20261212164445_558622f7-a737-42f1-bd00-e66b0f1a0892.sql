ALTER TABLE public.whatsapp_campanhas
  ADD COLUMN IF NOT EXISTS proximo_destinatario integer NOT NULL DEFAULT 0;

ALTER TABLE public.whatsapp_campanhas
  ADD CONSTRAINT whatsapp_campanhas_proximo_destinatario_positivo
  CHECK (proximo_destinatario >= 0);

COMMENT ON COLUMN public.whatsapp_campanhas.proximo_destinatario IS 'Posição do próximo destinatário no lote pausado; volta a zero ao concluir.';