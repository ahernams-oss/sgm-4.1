CREATE OR REPLACE FUNCTION public.destinatario_telefone_cadastrado(_digitos text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH d AS (
    SELECT CASE WHEN length(x) IN (12, 13) AND x LIKE '55%' THEN substr(x, 3) ELSE x END v
    FROM (SELECT regexp_replace(coalesce(_digitos,''), '\D', '', 'g') x) s
  )
  SELECT length((SELECT v FROM d)) >= 8 AND (
       EXISTS (SELECT 1 FROM public.usuarios t, d WHERE regexp_replace(coalesce(t.telefone,''), '\D', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (SELECT 1 FROM public.funcionarios t, d WHERE regexp_replace(concat_ws(' ', t.telefone, t.telefone_whatsapp), '\D', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (SELECT 1 FROM public.clientes t, d WHERE regexp_replace(concat_ws('|', t.celulares::text, t.telefones::text, t.telefones_whatsapp::text, t.telefone_celular::text, t.grupo_whatsapp::text, t.contato::text), '[^0-9|]', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (SELECT 1 FROM public.empresa t, d WHERE regexp_replace(t::text, '[^0-9,]', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (SELECT 1 FROM public.juridico_contatos_notificacao t, d WHERE regexp_replace(coalesce(t.telefone_whatsapp,''), '\D', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (SELECT 1 FROM public.licitacoes_telefones_notificacao t, d WHERE regexp_replace(coalesce(t.telefone,''), '\D', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (SELECT 1 FROM public.comunicacao_grupos t, d WHERE regexp_replace(t::text, '[^0-9,]', '', 'g') LIKE '%' || d.v || '%')
    OR EXISTS (
      SELECT 1
      FROM public.processos_seletivos t
      CROSS JOIN LATERAL jsonb_array_elements(coalesce(t.candidatos, '[]'::jsonb)) c
      CROSS JOIN d
      WHERE regexp_replace(coalesce(c.value->>'telefone',''), '\D', '', 'g') LIKE '%' || d.v || '%'
    )
  )
$$;
REVOKE ALL ON FUNCTION public.destinatario_telefone_cadastrado(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.destinatario_telefone_cadastrado(text) TO service_role;