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

type Incoming = { ext: string; pending: boolean; type: "income" | "expense"; cents: number; date: string; note: string };
type PoolRow = { id: string; type: string; amount_cents: number; date: string; external_id: string | null };

const DAY = 86_400_000;
const daysApart = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) / DAY;

/**
 * Pulls the movements of every account of a link and stores the new ones.
 *
 * Card payments sit as pending for a few days before they're booked, so both
 * are imported. A pending one is stored with an `eb:p:` id; when it books,
 * the booked movement takes over that row (keeping any edits), and a pending
 * one that vanishes without booking (cancelled authorisation) is removed.
 *
 * A movement that's already in the Wallet without a bank id (Apple Pay
 * shortcut, manual entry, statement import), same direction and amount
 * within 2 days, is claimed instead of duplicated.
 */
export async function syncLink(sb: SupabaseClient, link: LinkRow): Promise<{ added: number; matched: number }> {
  const walletAccount =
    link.wallet_account ??
    ((await sb.from("ggv_accounts").select("id").order("created_at", { ascending: true }).limit(1)).data?.[0]?.id as
      | string
      | undefined);
  if (!walletAccount) throw new Error("Cria primeiro uma conta na Wallet.");

  const since = link.last_sync ? new Date(new Date(link.last_sync).getTime() - 7 * DAY) : new Date(Date.now() - 90 * DAY);

  const incoming: Incoming[] = [];
  for (const acc of link.accounts) {
    let cont: string | undefined;
    for (let page = 0; page < 20; page++) {
      const q = new URLSearchParams({ date_from: iso(since) });
      if (cont) q.set("continuation_key", cont);
      const j = await eb<{ transactions?: EbTransaction[]; continuation_key?: string | null }>(
        `/accounts/${encodeURIComponent(acc.uid)}/transactions?${q}`
      );
      for (const t of j.transactions ?? []) {
        const pending = t.status === "PDNG";
        if (t.status && t.status !== "BOOK" && !pending) continue; // cancelled, info…
        const amount = Math.round(Math.abs(Number(t.transaction_amount.amount)) * 100);
        const date = pending
          ? (t.transaction_date ?? t.value_date ?? t.booking_date)
          : (t.booking_date ?? t.value_date ?? t.transaction_date);
        if (!amount || !date) continue;
        const id = externalId(t, acc.uid);
        incoming.push({
          ext: pending ? id.replace(/^eb:/, "eb:p:") : id,
          pending,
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

  // Same movement can show up twice across pages; keep the first.
  const seen = new Set<string>();
  const all = incoming.filter((i) => !seen.has(i.ext) && seen.add(i.ext));
  const pendingNow = new Set(all.filter((i) => i.pending).map((i) => i.ext));

  const exts = all.map((i) => i.ext);
  const have = new Set<string>();
  for (let i = 0; i < exts.length; i += 100) {
    const { data: known, error } = await sb
      .from("ggv_transactions")
      .select("external_id")
      .in("external_id", exts.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const k of known ?? []) have.add(k.external_id as string);
  }
  // Booked first, so they can take over their pending rows.
  const fresh = all.filter((i) => !have.has(i.ext)).sort((a, b) => Number(a.pending) - Number(b.pending));

  let matched = 0;
  const inserts: Record<string, unknown>[] = [];
  if (fresh.length) {
    // Rows that may be claimed: no bank id yet, or still pending.
    const dates = fresh.map((f) => f.date).sort();
    const from = iso(new Date(new Date(dates[0]).getTime() - 4 * DAY));
    const to = iso(new Date(new Date(dates[dates.length - 1]).getTime() + 4 * DAY));
    const { data: loose, error } = await sb
      .from("ggv_transactions")
      .select("id, type, amount_cents, date, external_id")
      .or('external_id.is.null,external_id.like."eb:p:*"')
      .gte("date", from)
      .lte("date", to);
    if (error) throw new Error(error.message);
    const pool = [...(loose ?? [])] as PoolRow[];

    for (const f of fresh) {
      const same = (p: PoolRow) => p.type === f.type && p.amount_cents === f.cents;
      let i = -1;
      if (!f.pending) {
        // Its own pending row (same bank id), else any pending row that matches.
        i = pool.findIndex((p) => p.external_id === f.ext.replace(/^eb:/, "eb:p:"));
        if (i < 0)
          i = pool.findIndex(
            (p) => p.external_id?.startsWith("eb:p:") && !pendingNow.has(p.external_id) && same(p) && daysApart(p.date, f.date) <= 4
          );
      }
      if (i < 0) i = pool.findIndex((p) => p.external_id === null && same(p) && daysApart(p.date, f.date) <= 2);
      if (i >= 0) {
        // Booking can shift the date; the booked one wins. Edits to note and category stay.
        const patch: Record<string, unknown> = { external_id: f.ext };
        if (!f.pending && pool[i].external_id?.startsWith("eb:p:")) patch.date = f.date;
        await sb.from("ggv_transactions").update(patch).eq("id", pool[i].id);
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

  // Pending rows in the window the bank no longer reports: cancelled.
  const { data: stale } = await sb
    .from("ggv_transactions")
    .select("id, external_id")
    .like("external_id", "eb:p:%")
    .gte("date", iso(since));
  const gone = (stale ?? []).filter((r) => !pendingNow.has(r.external_id as string)).map((r) => r.id as string);
  if (gone.length) await sb.from("ggv_transactions").delete().in("id", gone);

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
