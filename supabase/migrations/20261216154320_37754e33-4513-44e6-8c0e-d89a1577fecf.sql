-- A numeração automática lia apenas os registros visíveis ao usuário (escopo por cliente),
-- repetindo números já usados por outros clientes. Passa a considerar todos os registros.
ALTER FUNCTION public.set_next_rcs_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_os_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_ss_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_orcamento_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_orcamento_sco_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_rdo_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_nfse_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_boletim_medicao_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_contrato_terceiro_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_eventograma_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_laudo_condenacao_numero() SECURITY DEFINER;
ALTER FUNCTION public.set_next_cliente_codigo() SECURITY DEFINER;

REVOKE EXECUTE ON FUNCTION
  public.set_next_rcs_numero(), public.set_next_os_numero(), public.set_next_ss_numero(),
  public.set_next_orcamento_numero(), public.set_next_orcamento_sco_numero(), public.set_next_rdo_numero(),
  public.set_next_nfse_numero(), public.set_next_boletim_medicao_numero(),
  public.set_next_contrato_terceiro_numero(), public.set_next_eventograma_numero(),
  public.set_next_laudo_condenacao_numero(), public.set_next_cliente_codigo()
FROM PUBLIC, anon, authenticated;