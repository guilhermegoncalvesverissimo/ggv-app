-- Fotos dos projetos (mesmo bucket privado das viagens, pasta projects/).
alter table public.ggv_projects
  add column if not exists photos jsonb not null default '[]'::jsonb;
