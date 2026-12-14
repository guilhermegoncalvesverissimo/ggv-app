-- Roupa: peças que quero comprar (e as que já comprei).
create extension if not exists pgcrypto;

create table if not exists public.ggv_clothes (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  brand        text,
  category     text not null default 'outros',
  link         text,
  -- Foto da loja (URL) ou tirada por mim (data URL JPEG pequena).
  image        text,
  price_cents  integer check (price_cents >= 0),
  size         text,
  status       text not null default 'want' check (status in ('want', 'bought')),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists ggv_clothes_created_at_idx on public.ggv_clothes (created_at desc);

alter table public.ggv_clothes enable row level security;
-- No policies = service-role-only (the Next.js proxy enforces auth first).
