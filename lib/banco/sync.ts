import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { guessCategory } from "@/lib/wallet/merchant";
import { eb, type EbTransaction } from "./enable";

export type LinkRow = {
  id: string;
  session_id: string;
  aspsp_name: string;
  aspsp_country: string;
  valid_until: string | null;
  accounts: { uid: string; iban?: string; name?: string }[];
  wallet_account: string | null;
  last_sync: string | null;
  last_error: string | null;
  created_at: string;
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

function describe(t: EbTransaction): string {
  const out = t.credit_debit_indicator === "DBIT";
  const party = (out ? t.creditor?.name : t.debtor?.name)?.trim();
  const info = (t.remittance_information ?? []).join(" ").trim();
  const mbway = /mb ?way/i.test(`${info} ${t.note ?? ""}`);
  const base = party || info || (out ? "Pagamento" : "Recebimento");
  return (mbway && !/mb ?way/i.test(base) ? `MB WAY · ${base}` : base).replace(/\s+/g, " ").slice(0, 120);
}

function externalId(t: EbTransaction, accountUid: string): string {
  const id = t.transaction_id || t.entry_reference;
  if (id) return `eb:${id}`;
  const key = [accountUid, t.booking_date ?? t.value_date, t.transaction_amount.amount, t.credit_debit_indicator, describe(t)].join("|");
  return `eb:h:${createHash("sha256").update(key).digest("hex").slice(0, 24)}`;
}

/**
 * Pulls booked transactions for every account of a link and stores the new
 * ones. A movement that's already in the Wallet without a bank id (Apple
 * Pay shortcut, manual entry, statement import), same direction and amount
 * within 2 days, is claimed instead of duplicated.
 */
export async function syncLink(sb: SupabaseClient, link: LinkRow): Promise<{ added: number; matched: number }> {
  const walletAccount =
    link.wallet_account ??
    ((await sb.from("ggv_accounts").select("id").order("created_at", { ascending: true }).limit(1)).data?.[0]?.id as
      | string
      | undefined);
  if (!walletAccount) throw new Error("Cria primeiro uma conta na Wallet.");

  const since = link.last_sync
    ? new Date(new Date(link.last_sync).getTime() - 5 * 86_400_000)
    : new Date(Date.now() - 90 * 86_400_000);

  const incoming: { ext: string; type: "income" | "expense"; cents: number; date: string; note: string }[] = [];
  for (const acc of link.accounts) {
    let cont: string | undefined;
    for (let page = 0; page < 20; page++) {
      const q = new URLSearchParams({ date_from: iso(since) });
      if (cont) q.set("continuation_key", cont);
      const j = await eb<{ transactions?: EbTransaction[]; continuation_key?: string | null }>(
        `/accounts/${encodeURIComponent(acc.uid)}/transactions?${q}`
      );
      for (const t of j.transactions ?? []) {
        if (t.status && t.status !== "BOOK") continue; // pending ones change id when they settle
        const amount = Math.round(Math.abs(Number(t.transaction_amount.amount)) * 100);
        const date = t.booking_date ?? t.value_date ?? t.transaction_date;
        if (!amount || !date) continue;
        incoming.push({
          ext: externalId(t, acc.uid),
          type: t.credit_debit_indicator === "DBIT" ? "expense" : "income",
          cents: amount,
          date: date.slice(0, 10),
          note: describe(t),
        });
      }
      cont = j.continuation_key ?? undefined;
      if (!cont) break;
    }
  }
  if (!incoming.length) return { added: 0, matched: 0 };

  // Same movement can show up twice across pages; keep the first.
  const seen = new Set<string>();
  incoming.splice(0, incoming.length, ...incoming.filter((i) => !seen.has(i.ext) && seen.add(i.ext)));

  const exts = incoming.map((i) => i.ext);
  const have = new Set<string>();
  for (let i = 0; i < exts.length; i += 100) {
    const { data: known, error } = await sb
      .from("ggv_transactions")
      .select("external_id")
      .in("external_id", exts.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const k of known ?? []) have.add(k.external_id as string);
  }
  const fresh = incoming.filter((i) => !have.has(i.ext));
  if (!fresh.length) return { added: 0, matched: 0 };

  // Candidates to claim: rows with no bank id around these dates.
  const dates = fresh.map((f) => f.date).sort();
  const from = iso(new Date(new Date(dates[0]).getTime() - 2 * 86_400_000));
  const to = iso(new Date(new Date(dates[dates.length - 1]).getTime() + 2 * 86_400_000));
  const { data: loose } = await sb
    .from("ggv_transactions")
    .select("id, type, amount_cents, date")
    .is("external_id", null)
    .gte("date", from)
    .lte("date", to);
  const pool = [...(loose ?? [])] as { id: string; type: string; amount_cents: number; date: string }[];

  let matched = 0;
  const inserts: Record<string, unknown>[] = [];
  for (const f of fresh) {
    const day = new Date(f.date).getTime();
    const i = pool.findIndex(
      (p) => p.type === f.type && p.amount_cents === f.cents && Math.abs(new Date(p.date).getTime() - day) <= 2 * 86_400_000
    );
    if (i >= 0) {
      await sb.from("ggv_transactions").update({ external_id: f.ext }).eq("id", pool[i].id);
      pool.splice(i, 1);
      matched++;
      continue;
    }
    inserts.push({
      account_id: walletAccount,
      type: f.type,
      amount_cents: f.cents,
      category: f.type === "expense" ? guessCategory(f.note) : "other-income",
      note: f.note,
      date: f.date,
      external_id: f.ext,
    });
  }
  // The unique index on external_id is partial, which ON CONFLICT can't use,
  // so plain inserts. A clash (two syncs at once) only means "already there".
  if (inserts.length) {
    const { error } = await sb.from("ggv_transactions").insert(inserts);
    if (error?.code === "23505") {
      for (const row of inserts) {
        const { error: e } = await sb.from("ggv_transactions").insert(row);
        if (e && e.code !== "23505") throw new Error(e.message);
      }
    } else if (error) throw new Error(error.message);
  }
  return { added: inserts.length, matched };
}

/** Syncs every link, recording the outcome on each. */
export async function syncAll(sb: SupabaseClient) {
  const { data, error } = await sb.from("ggv_bank_links").select("*");
  if (error) throw new Error(error.message);
  const results = [];
  for (const link of (data ?? []) as LinkRow[]) {
    try {
      const r = await syncLink(sb, link);
      await sb.from("ggv_bank_links").update({ last_sync: new Date().toISOString(), last_error: null }).eq("id", link.id);
      results.push({ id: link.id, ...r });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await sb.from("ggv_bank_links").update({ last_error: msg.slice(0, 500) }).eq("id", link.id);
      results.push({ id: link.id, error: msg });
    }
  }
  return results;
}
