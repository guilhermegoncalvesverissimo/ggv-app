-- Investimentos: cada compra (transação com categoria Investimento) pode dizer
-- a que ativo pertence, e cada ativo guarda o valor atual para avaliar.
alter table public.ggv_transactions add column if not exists asset text;

create table if not exists public.ggv_assets (
  name        text primary key,
  value_cents integer check (value_cents >= 0),
  valued_at   timestamptz,
  notes       text,
  updated_at  timestamptz not null default now()
);
alter table public.ggv_assets enable row level security;
