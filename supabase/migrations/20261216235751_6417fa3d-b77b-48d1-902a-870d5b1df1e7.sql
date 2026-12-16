CREATE TABLE public.whatsapp_fila (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  telefone text NOT NULL,
  mensagem text NOT NULL,
  origem text NOT NULL,
  referencia text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','enviando','enviado','falhou','cancelado')),
  previsto_para timestamptz NOT NULL DEFAULT now(),
  enviado_em timestamptz,
  erro text,
  reservado_ate timestamptz,
  criado_por uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX whatsapp_fila_pendentes_idx ON public.whatsapp_fila (previsto_para, created_at) WHERE status IN ('pendente','enviando');
CREATE INDEX whatsapp_fila_referencia_idx ON public.whatsapp_fila (referencia text_pattern_ops);

ALTER TABLE public.whatsapp_fila ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.whatsapp_fila FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, origem, referencia, status, previsto_para, enviado_em, erro, created_at) ON public.whatsapp_fila TO authenticated;
GRANT ALL ON public.whatsapp_fila TO service_role;

CREATE POLICY "whatsapp_fila_leitura_logado" ON public.whatsapp_fila
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

-- Inclui na fila e devolve a previsão de envio. Serializa pela mesma linha de controle do intervalo.
CREATE OR REPLACE FUNCTION public.sgm_fila_whatsapp_incluir(
  _telefone text, _mensagem text, _origem text, _referencia text, _criado_por uuid, _segundos integer
) RETURNS TABLE (id uuid, previsto_para timestamptz)
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _livre_em timestamptz;
  _ultimo timestamptz;
  _previsto timestamptz;
  _id uuid;
BEGIN
  IF _segundos IS NULL OR _segundos < 12 OR _segundos > 180 THEN
    RAISE EXCEPTION 'O intervalo de WhatsApp deve estar entre 12 e 180 segundos.';
  END IF;

  SELECT c.proximo_envio_em INTO _livre_em
    FROM public.whatsapp_controle_envio AS c WHERE c.id = true FOR UPDATE;

  IF coalesce(_referencia, '') <> '' THEN
    UPDATE public.whatsapp_fila AS f
      SET status = 'cancelado', erro = 'Substituída por um novo envio.', updated_at = clock_timestamp()
      WHERE f.status = 'pendente' AND f.origem = _origem AND f.referencia = _referencia;
  END IF;

  SELECT max(f.previsto_para) INTO _ultimo
    FROM public.whatsapp_fila AS f WHERE f.status IN ('pendente','enviando');

  _previsto := greatest(
    clock_timestamp(),
    coalesce(_livre_em, clock_timestamp()),
    coalesce(_ultimo + make_interval(secs => _segundos), clock_timestamp())
  );

  INSERT INTO public.whatsapp_fila (telefone, mensagem, origem, referencia, previsto_para, criado_por)
    VALUES (_telefone, _mensagem, _origem, coalesce(_referencia, ''), _previsto, _criado_por)
    RETURNING whatsapp_fila.id INTO _id;

  RETURN QUERY SELECT _id, _previsto;
END;
$$;

-- Reserva a mensagem mais antiga para envio. Reservas vencidas viram falha: o resultado é incerto
-- e o sistema não reenvia sozinho, para não duplicar mensagens.
CREATE OR REPLACE FUNCTION public.sgm_fila_whatsapp_reservar()
RETURNS TABLE (id uuid, telefone text, mensagem text)
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _id uuid;
BEGIN
  UPDATE public.whatsapp_fila AS f
    SET status = 'falhou', erro = 'Envio interrompido antes da confirmação. Confira com o destinatário e reenvie se necessário.',
        reservado_ate = NULL, updated_at = clock_timestamp()
    WHERE f.status = 'enviando' AND f.reservado_ate < clock_timestamp();

  SELECT f.id INTO _id
    FROM public.whatsapp_fila AS f
    WHERE f.status = 'pendente'
    ORDER BY f.previsto_para, f.created_at
    LIMIT 1
    FOR UPDATE SKIP LOCKED;

  IF _id IS NULL THEN RETURN; END IF;

  RETURN QUERY
    UPDATE public.whatsapp_fila AS f
      SET status = 'enviando', reservado_ate = clock_timestamp() + interval '3 minutes', updated_at = clock_timestamp()
      WHERE f.id = _id
      RETURNING f.id, f.telefone, f.mensagem;
END;
$$;

REVOKE ALL ON FUNCTION public.sgm_fila_whatsapp_incluir(text, text, text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sgm_fila_whatsapp_reservar() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sgm_fila_whatsapp_incluir(text, text, text, text, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.sgm_fila_whatsapp_reservar() TO service_role;