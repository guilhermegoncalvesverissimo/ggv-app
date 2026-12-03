-- Fontes de rendimento (salário, freelance, rendas…) e quanto rende cada uma.
create extension if not exists pgcrypto;

create table if not exists public.ggv_income_sources (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  emoji         text,
  color         text not null,
  amount_cents  integer not null check (amount_cents >= 0),
  cycle         text not null default 'monthly' check (cycle in ('weekly', 'monthly', 'yearly')),
  pay_day       smallint check (pay_day between 1 and 31),
  match         text,
  account_id    uuid references public.ggv_accounts(id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.ggv_income_sources enable row level security;
-- No policies = service-role-only (the Next.js proxy enforces auth first).
