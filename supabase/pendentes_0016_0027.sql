-- ===== 0016_encounter_details.sql =====
-- Observações e fotos em cada encontro (Networking).
alter table public.encounters add column if not exists notes text;
alter table public.encounters add column if not exists photos jsonb not null default '[]'::jsonb;

-- ===== 0017_subscriptions.sql =====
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

-- ===== 0018_hook_log.sql =====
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

-- ===== 0019_bank_link.sql =====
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

-- ===== 0020_income_sources.sql =====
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

-- ===== 0021_loans.sql =====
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

-- ===== 0022_clothes.sql =====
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

-- ===== 0023_reimbursements.sql =====
-- Reembolsos: uma entrada pode pagar partes de despesas (jantar pago por mim,
-- os amigos devolvem). [{ "txId": "<uuid da despesa>", "amountCents": 2333 }]
alter table public.ggv_transactions add column if not exists covers jsonb;

-- ===== 0024_merge_transactions.sql =====
-- Juntar transações: as que entram noutra ficam guardadas (com o id do banco,
-- para a sincronização não as voltar a criar), mas escondidas, e o valor delas
-- soma-se ao da transação onde entraram.
alter table public.ggv_transactions
  add column if not exists merged_into uuid references public.ggv_transactions(id) on delete set null;
create index if not exists ggv_transactions_merged_into_idx
  on public.ggv_transactions (merged_into) where merged_into is not null;

-- ===== 0025_investments.sql =====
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

-- ===== 0026_split_history.sql =====
-- Histórico de divisões e marca de "editada".
-- split_of: a parte criada ao dividir aponta para a transação original.
-- edited_at: quando a transação foi mudada na app (valor, categoria, data, nota…).
alter table public.ggv_transactions
  add column if not exists split_of uuid references public.ggv_transactions(id) on delete set null;
alter table public.ggv_transactions add column if not exists edited_at timestamptz;
create index if not exists ggv_transactions_split_of_idx
  on public.ggv_transactions (split_of) where split_of is not null;

-- ===== 0027_shared_expenses.sql =====
-- "Paguei eu": despesas pagas por mim e divididas com outras pessoas.
-- [{ "name": "Migas", "amountCents": 1126 }]. Cada pessoa fica paga quando um
-- reembolso (covers) lhe é associado com "person".
alter table public.ggv_transactions add column if not exists debtors jsonb;

