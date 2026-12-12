create table if not exists public.relatorios_ferias_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  arquivo_path text not null,
  motivo text,
  expira_em timestamptz not null,
  ativo boolean not null default true,
  aberturas integer not null default 0,
  criado_em timestamptz not null default now()
);

comment on table public.relatorios_ferias_links is 'Links do relatório de férias enviados ao RH; a abertura é conferida no servidor a cada acesso.';

grant insert on public.relatorios_ferias_links to authenticated;
grant all on public.relatorios_ferias_links to service_role;

alter table public.relatorios_ferias_links enable row level security;

create policy relatorios_ferias_links_inserir on public.relatorios_ferias_links
  for insert to authenticated
  with check (public.has_module('mapa_funcionarios'));