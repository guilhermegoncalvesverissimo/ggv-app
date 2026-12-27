-- "Paguei eu": despesas pagas por mim e divididas com outras pessoas.
-- [{ "name": "Migas", "amountCents": 1126 }]. Cada pessoa fica paga quando um
-- reembolso (covers) lhe é associado com "person".
alter table public.ggv_transactions add column if not exists debtors jsonb;
