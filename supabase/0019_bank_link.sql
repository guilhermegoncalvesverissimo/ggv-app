-- Ligação ao banco (Open Banking via Enable Banking) e movimentos importados.
create table if not exists public.ggv_bank_links (
  id               uuid primary key default gen_random_uuid(),
  session_id       text not null unique,
  aspsp_name       text not null,
  aspsp_country    text not null,
  valid_until      timestamptz,
  accounts         jsonb not null default '[]'::jsonb,
  wallet_account   uuid references public.ggv_accounts(id) on delete set null,
  last_sync        timestamptz,
  last_error       text,
  created_at       timestamptz not null default now()
);
alter table public.ggv_bank_links enable row level security;

-- Id do movimento no banco: evita importar o mesmo duas vezes.
alter table public.ggv_transactions add column if not exists external_id text;
create unique index if not exists ggv_transactions_external_id_idx
  on public.ggv_transactions (external_id) where external_id is not null;
