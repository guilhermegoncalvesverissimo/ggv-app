-- Registo das chamadas do atalho Apple Pay (para perceber falhas).
create table if not exists public.ggv_hook_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  status      int not null,
  message     text,
  body        text
);
create index if not exists ggv_hook_log_at_idx on public.ggv_hook_log (at desc);
alter table public.ggv_hook_log enable row level security;
