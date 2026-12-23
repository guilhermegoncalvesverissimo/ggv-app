-- Histórico de divisões e marca de "editada".
-- split_of: a parte criada ao dividir aponta para a transação original.
-- edited_at: quando a transação foi mudada na app (valor, categoria, data, nota…).
alter table public.ggv_transactions
  add column if not exists split_of uuid references public.ggv_transactions(id) on delete set null;
alter table public.ggv_transactions add column if not exists edited_at timestamptz;
create index if not exists ggv_transactions_split_of_idx
  on public.ggv_transactions (split_of) where split_of is not null;
