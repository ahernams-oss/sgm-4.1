ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS time_compras boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.sgm_tem_permissao(_chave text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT EXISTS (
 SELECT 1 FROM public.usuarios u
 LEFT JOIN public.cargos c ON c.id::text = u.cargo_id
 LEFT JOIN public.perfis_acesso p ON p.id::text = u.perfil_acesso_id
 WHERE u.auth_user_id = auth.uid() AND u.ativo IS DISTINCT FROM false
 AND NOT public.sgm_cargo_bloqueia_administracao(c.nome,_chave)
 AND ((public.sgm_cargo_acesso_total(c.nome) AND NOT public.sgm_modulo_exige_perfil(_chave))
 OR coalesce(p.permissoes ->> _chave,'') = 'true'
 OR (u.time_compras AND _chave IN ('fornecedores','fornecedores.criar'))))
$function$;

CREATE OR REPLACE FUNCTION public.has_module_prefix(_prefixo text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT EXISTS (
 SELECT 1 FROM public.usuarios u
 LEFT JOIN public.cargos c ON c.id::text = u.cargo_id
 LEFT JOIN public.perfis_acesso p ON p.id::text = u.perfil_acesso_id
 WHERE u.auth_user_id = auth.uid() AND u.ativo IS DISTINCT FROM false
 AND NOT public.sgm_cargo_bloqueia_administracao(c.nome,_prefixo)
 AND ((public.sgm_cargo_acesso_total(c.nome) AND NOT public.sgm_modulo_exige_perfil(_prefixo))
 OR (u.time_compras AND _prefixo IN ('fornecedores','fornecedores.criar'))
 OR EXISTS (SELECT 1 FROM jsonb_each_text(coalesce(p.permissoes,'{}'::jsonb)) kv
 WHERE (kv.key = _prefixo OR starts_with(kv.key,_prefixo || '.')) AND kv.value = 'true')))
$function$;

CREATE OR REPLACE FUNCTION public.sgm_guarda_usuarios()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    new.auth_user_id := null;
  end if;
  if tg_op = 'UPDATE' and (new.auth_user_id is distinct from old.auth_user_id
                           or new.senha_status is distinct from old.senha_status) then
    raise exception 'O vínculo de login e a situação da senha só podem ser alterados pelo servidor.'
      using errcode = '42501';
  end if;

  if public.is_acesso_total() then
    return coalesce(new, old);
  end if;

  if tg_op in ('UPDATE', 'DELETE') and exists (
       select 1 from public.cargos c
       where c.id::text = old.cargo_id and public.sgm_cargo_acesso_total(c.nome)) then
    raise exception 'Somente quem tem acesso total pode alterar ou excluir um usuário com acesso total.'
      using errcode = '42501';
  end if;
  if tg_op in ('INSERT', 'UPDATE') and exists (
       select 1 from public.cargos c
       where c.id::text = new.cargo_id and public.sgm_cargo_acesso_total(c.nome)) then
    raise exception 'Somente quem tem acesso total pode atribuir um cargo com acesso total.'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.auth_user_id = auth.uid() and (
       nullif(new.cargo_id, '') is distinct from nullif(old.cargo_id, '')
       or nullif(new.perfil_acesso_id, '') is distinct from nullif(old.perfil_acesso_id, '')
       or new.limite_aprovacao_compras is distinct from old.limite_aprovacao_compras
       or new.limite_aprovacao_os is distinct from old.limite_aprovacao_os
       or new.time_compras is distinct from old.time_compras
       or coalesce(new.clientes_permitidos::jsonb, '[]'::jsonb) is distinct from coalesce(old.clientes_permitidos::jsonb, '[]'::jsonb)
       or coalesce(new.locais_permitidos::jsonb, '[]'::jsonb) is distinct from coalesce(old.locais_permitidos::jsonb, '[]'::jsonb)
       or lower(btrim(new.email)) is distinct from lower(btrim(old.email))) then
    raise exception 'Você não pode alterar o seu próprio cargo, perfil, limites de aprovação, time de compras, clientes, locais ou e-mail.'
      using errcode = '42501';
  end if;
  if tg_op = 'DELETE' and old.auth_user_id = auth.uid() then
    raise exception 'Você não pode excluir o seu próprio usuário.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $function$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'clientes') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clientes;
  END IF;
END $$;