CREATE OR REPLACE FUNCTION sgm_private.sgm_plano_manutencao_permitido(_plano uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$ select exists(select 1 from public.planos_manutencao p where p.id = _plano and sgm_private.sgm_cliente_permitido(p.cliente_id)) $$;

REVOKE ALL ON FUNCTION sgm_private.sgm_plano_manutencao_permitido(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sgm_private.sgm_plano_manutencao_permitido(uuid) TO authenticated, service_role;

CREATE INDEX IF NOT EXISTS plano_manutencao_atividades_plano_id_idx ON public.plano_manutencao_atividades (plano_id);
CREATE INDEX IF NOT EXISTS plano_manutencao_execucoes_plano_id_idx ON public.plano_manutencao_execucoes (plano_id);

DROP POLICY IF EXISTS sgm_equipamento_escopo ON public.plano_manutencao_atividades;
CREATE POLICY sgm_plano_escopo ON public.plano_manutencao_atividades
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (sgm_private.sgm_plano_manutencao_permitido(plano_id)
    AND (coalesce(equipamento_id, '') = '' OR sgm_private.sgm_equipamento_permitido(equipamento_id)))
  WITH CHECK (sgm_private.sgm_plano_manutencao_permitido(plano_id)
    AND (coalesce(equipamento_id, '') = '' OR sgm_private.sgm_equipamento_permitido(equipamento_id)));

DROP POLICY IF EXISTS sgm_plano_escopo ON public.plano_manutencao_execucoes;
CREATE POLICY sgm_plano_escopo ON public.plano_manutencao_execucoes
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (sgm_private.sgm_plano_manutencao_permitido(plano_id))
  WITH CHECK (sgm_private.sgm_plano_manutencao_permitido(plano_id));