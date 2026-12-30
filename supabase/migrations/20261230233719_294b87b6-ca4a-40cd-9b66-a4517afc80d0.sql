create or replace function public.medicao_exige_aprovacao()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _antigos jsonb := '[]'::jsonb;
  _novos jsonb := case when jsonb_typeof(new.medicoes) = 'array' then new.medicoes else '[]'::jsonb end;
  _medido_antigo numeric := 0;
begin
  -- Rotinas do servidor (sem sessão de usuário) e quem tem a permissão seguem sem restrição.
  if auth.uid() is null or public.has_module('medicoes.aprovar') then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    _antigos := case when jsonb_typeof(old.medicoes) = 'array' then old.medicoes else '[]'::jsonb end;
    _medido_antigo := coalesce(old.valor_total_medido, 0);
  end if;
  if exists (
    select 1
    from jsonb_array_elements(_novos) n
    left join jsonb_array_elements(_antigos) a on a.value ->> 'id' = n.value ->> 'id'
    where (a.value is null and coalesce(n.value ->> 'status', '') <> 'Aguardando Aprovação')
       or (a.value is not null and (
            coalesce(a.value ->> 'status', '') is distinct from coalesce(n.value ->> 'status', '')
            or (a.value ->> 'valor_total')::numeric is distinct from (n.value ->> 'valor_total')::numeric))
  ) then
    raise exception 'Somente usuário com permissão para aprovar medição pode liberar, reprovar ou alterar um lançamento.' using errcode = '42501';
  end if;
  if coalesce(new.valor_total_medido, 0) > _medido_antigo + 0.005 then
    raise exception 'O valor medido só aumenta com a aprovação do lançamento por usuário com permissão.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_medicao_exige_aprovacao on public.medicoes_servicos;
create trigger trg_medicao_exige_aprovacao
before insert or update on public.medicoes_servicos
for each row execute function public.medicao_exige_aprovacao();