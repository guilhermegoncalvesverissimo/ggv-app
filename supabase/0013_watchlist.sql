-- Séries e filmes: lista do que quero ver, estou a ver e já vi.
create extension if not exists pgcrypto;

create table if not exists public.ggv_watchlist (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('movie', 'series')),
  title        text not null,
  year         int,
  poster_url   text,
  external_id  text,
  status       text not null default 'want' check (status in ('want', 'watching', 'done')),
  rating       int check (rating between 1 and 5),
  season       int,
  episode      int,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists ggv_watchlist_updated_at_idx on public.ggv_watchlist (updated_at desc);

alter table public.ggv_watchlist enable row level security;
-- No policies = service-role-only (the Next.js proxy enforces auth first).
