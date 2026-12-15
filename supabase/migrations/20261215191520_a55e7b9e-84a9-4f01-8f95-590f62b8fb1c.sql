DROP POLICY IF EXISTS sgm_clientes_cadastro_modulo ON public.clientes;
CREATE POLICY sgm_clientes_cadastro_modulo ON public.clientes
AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (
  (tipo = 'Fornecedor' AND public.sgm_tem_permissao('fornecedores.criar'))
  OR (tipo IS DISTINCT FROM 'Fornecedor' AND public.sgm_tem_permissao('clientes.criar'))
);