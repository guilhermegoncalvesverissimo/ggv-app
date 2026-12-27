import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import type { Account, Transaction, WalletEvent } from "@/lib/wallet/types";
import type { Category } from "@/lib/wallet/categories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AccountRow = {
  id: string;
  name: string;
  color: string;
  emoji: string | null;
  created_at: string;
};
type TxRow = {
  id: string;
  account_id: string;
  type: "income" | "expense";
  amount_cents: number;
  category: string;
  note: string | null;
  date: string;
  event_id?: string | null;
  covers?: { txId: string; amountCents: number }[] | null;
  merged_into?: string | null;
  asset?: string | null;
  split_of?: string | null;
  edited_at?: string | null;
  debtors?: { name: string; amountCents: number }[] | null;
  external_id?: string | null;
  created_at: string;
};
type EventRow = {
  id: string;
  name: string;
  emoji: string | null;
  color: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
};
type CategoryRow = {
  id: string;
  label: string;
  emoji: string;
  type: "income" | "expense";
};

function toAccount(r: AccountRow): Account {
  return {
    id: r.id,
    name: r.name,
    color: r.color,
    emoji: r.emoji ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  };
}
function toTx(r: TxRow): Transaction {
  return {
    id: r.id,
    accountId: r.account_id,
    type: r.type,
    amountCents: r.amount_cents,
    category: r.category,
    note: r.note ?? undefined,
    date: r.date,
    eventId: r.event_id ?? undefined,
    covers: Array.isArray(r.covers) && r.covers.length ? r.covers : undefined,
    mergedInto: r.merged_into ?? undefined,
    asset: r.asset ?? undefined,
    splitOf: r.split_of ?? undefined,
    debtors: Array.isArray(r.debtors) && r.debtors.length ? r.debtors : undefined,
    edited: r.edited_at ? true : undefined,
    editedAt: r.edited_at ?? undefined,
    fromBank: r.external_id ? true : undefined,
    createdAt: new Date(r.created_at).getTime(),
  };
}
function toEvent(r: EventRow): WalletEvent {
  return {
    id: r.id,
    name: r.name,
    emoji: r.emoji ?? undefined,
    color: r.color,
    startDate: r.start_date ?? undefined,
    endDate: r.end_date ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  };
}
function toCategory(r: CategoryRow): Category {
  return {
    id: r.id,
    label: r.label,
    emoji: r.emoji,
    type: r.type,
    custom: true,
  };
}

const tableMissing = (msg?: string) =>
  !!msg && /could not find the table|does not exist/i.test(msg);

export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json(
      { error: "Storage not configured" },
      { status: 503 }
    );
  }
  const [
    { data: acc, error: aErr },
    { data: tx, error: tErr },
    { data: cats, error: cErr },
    { data: buds, error: bErr },
    { data: evs, error: eErr },
  ] = await Promise.all([
    sb
      .from("ggv_accounts")
      .select("*")
      .order("created_at", { ascending: true }),
    sb.from("ggv_transactions").select("*"),
    sb
      .from("ggv_categories")
      .select("*")
      .order("created_at", { ascending: true }),
    sb.from("ggv_budgets").select("category, amount_cents"),
    sb
      .from("ggv_wallet_events")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  // Accounts/transactions tables missing → degrade gracefully.
  if (tableMissing(aErr?.message) || tableMissing(tErr?.message)) {
    return NextResponse.json({
      accounts: [],
      transactions: [],
      categories: [],
      note: "storage_not_configured",
    });
  }
  if (aErr) return NextResponse.json({ error: aErr.message }, { status: 500 });
  if (tErr) return NextResponse.json({ error: tErr.message }, { status: 500 });

  // ggv_categories / ggv_budgets are independent - if just one is missing,
  // return the rest with an empty list for the missing one.
  const categories = tableMissing(cErr?.message)
    ? []
    : ((cats ?? []) as CategoryRow[]).map(toCategory);

  const budgets = tableMissing(bErr?.message)
    ? []
    : (
        (buds ?? []) as { category: string; amount_cents: number }[]
      ).map((b) => ({ category: b.category, amountCents: b.amount_cents }));

  const events = eErr ? [] : ((evs ?? []) as EventRow[]).map(toEvent);

  return NextResponse.json({
    events,
    accounts: ((acc ?? []) as AccountRow[]).map(toAccount),
    transactions: ((tx ?? []) as TxRow[]).map(toTx),
    categories,
    budgets,
  });
}
