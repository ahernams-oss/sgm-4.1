GRANT DELETE ON public.funcionarios_certificados TO authenticated;
CREATE POLICY "func_certificados_exclusao_gestao" ON public.funcionarios_certificados
  FOR DELETE TO authenticated
  USING (public.sgm_tem_permissao('funcionarios.editar'));

CREATE POLICY "func_certificados_arquivo_exclusao" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'funcionarios-certificados'
    AND public.sgm_tem_permissao('funcionarios.editar')
    AND sgm_private.sgm_funcionario_permitido((storage.foldername(name))[1])
  );