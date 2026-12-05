-- Empréstimos com garantia em cripto (ex.: USDC com garantia em BTC).
create extension if not exists pgcrypto;

create table if not exists public.ggv_loans (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  platform         text,
  borrowed_asset   text not null default 'USDC',
  principal        double precision not null check (principal >= 0),
  principal_eur    double precision,
  start_date       date not null,
  debt             double precision not null check (debt >= 0),
  debt_date        date not null,
  apr              double precision,
  collateral_asset text not null default 'BTC',
  margin_ltv       double precision not null default 70,
  liquidation_ltv  double precision not null default 80,
  -- [{ id, date, kind: 'deposit' | 'withdraw', amount, eur }]
  events           jsonb not null default '[]'::jsonb,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

alter table public.ggv_loans enable row level security;
-- No policies = service-role-only (the Next.js proxy enforces auth first).
