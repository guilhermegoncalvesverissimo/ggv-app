-- Reembolsos: uma entrada pode pagar partes de despesas (jantar pago por mim,
-- os amigos devolvem). [{ "txId": "<uuid da despesa>", "amountCents": 2333 }]
alter table public.ggv_transactions add column if not exists covers jsonb;
