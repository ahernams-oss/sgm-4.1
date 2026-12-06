CREATE OR REPLACE FUNCTION sgm_private.sgm_cliente_permitido(_cliente_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
SELECT coalesce(_cliente_id, '') <> '' AND EXISTS (
  SELECT 1 FROM public.usuarios u
  LEFT JOIN public.cargos c ON c.id::text = u.cargo_id
  WHERE u.auth_user_id = auth.uid() AND u.ativo IS DISTINCT FROM false
    AND (public.sgm_normaliza_cargo(c.nome) = 'diretor geral lasant'
      OR coalesce(u.clientes_permitidos, '[]'::jsonb) ? _cliente_id)
);
$$;
REVOKE ALL ON FUNCTION sgm_private.sgm_cliente_permitido(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sgm_private.sgm_cliente_permitido(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sgm_clientes_acesso_atual()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
WITH usuario AS (
 SELECT u.clientes_permitidos,
   public.sgm_normaliza_cargo(c.nome) = 'diretor geral lasant' AS diretor
 FROM public.usuarios u LEFT JOIN public.cargos c ON c.id::text = u.cargo_id
 WHERE u.auth_user_id = auth.uid() AND u.ativo IS DISTINCT FROM false
)
SELECT cl.id::text FROM public.clientes cl
WHERE coalesce(cl.tipo, 'Cliente') = 'Cliente'
  AND EXISTS (SELECT 1 FROM usuario WHERE diretor)
UNION
SELECT j.value FROM usuario u
CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(u.clientes_permitidos, '[]'::jsonb)) j(value)
WHERE NOT coalesce(u.diretor, false);
$$;
REVOKE ALL ON FUNCTION public.sgm_clientes_acesso_atual() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sgm_clientes_acesso_atual() TO authenticated, service_role;