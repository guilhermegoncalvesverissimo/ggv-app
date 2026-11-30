-- Observações e fotos em cada encontro (Networking).
alter table public.encounters add column if not exists notes text;
alter table public.encounters add column if not exists photos jsonb not null default '[]'::jsonb;
