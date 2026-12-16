-- Juntar transações: as que entram noutra ficam guardadas (com o id do banco,
-- para a sincronização não as voltar a criar), mas escondidas, e o valor delas
-- soma-se ao da transação onde entraram.
alter table public.ggv_transactions
  add column if not exists merged_into uuid references public.ggv_transactions(id) on delete set null;
create index if not exists ggv_transactions_merged_into_idx
  on public.ggv_transactions (merged_into) where merged_into is not null;
