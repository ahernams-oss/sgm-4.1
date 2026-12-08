CREATE OR REPLACE FUNCTION sgm_private.mao_obra_permitido(_acao text, _cliente uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND sgm_private.sgm_cliente_permitido(_cliente::text)
    AND EXISTS (
      SELECT 1
      FROM usuarios u
      JOIN perfis_acesso p ON p.id::text = u.perfil_acesso_id
      WHERE u.auth_user_id = auth.uid()
        AND u.ativo IS DISTINCT FROM false
        AND (
          coalesce(p.permissoes->>('mao_obra.' || _acao), '') = 'true'
          OR coalesce(p.permissoes->>('os_mao_obra.' || _acao), '') = 'true'
        )
    );
$$;

REVOKE ALL ON FUNCTION sgm_private.mao_obra_permitido(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sgm_private.mao_obra_permitido(text, uuid) TO authenticated, service_role;