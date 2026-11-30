-- Subscrições ativas (Netflix, Spotify, ginásio…).
create extension if not exists pgcrypto;

create table if not exists public.ggv_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  emoji         text,
  color         text not null,
  amount_cents  integer not null check (amount_cents >= 0),
  cycle         text not null default 'monthly' check (cycle in ('weekly', 'monthly', 'yearly')),
  next_date     date,
  account_id    uuid references public.ggv_accounts(id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.ggv_subscriptions enable row level security;
-- No policies = service-role-only (the Next.js proxy enforces auth first).
