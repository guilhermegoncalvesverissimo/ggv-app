import type { Transaction } from "./types";

/*
 * Reimbursements. An income can say which expenses it pays back, and how much
 * of each (`covers`): the dinner you paid for three, and the two friends'
 * MB WAY back. The bank movements stay as they are; for categories, budgets
 * and totals the app counts only your share:
 *
 *   expense → its amount minus what reimbursements cover of it
 *   income  → its amount minus what it covers (what's left is real income)
 *
 * Net totals (in - out) don't change; the breakdowns stop being inflated.
 */

/** Cents of each expense paid back, by expense id. */
export function coveredById(txs: Transaction[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of txs)
    if (t.type === "income")
      for (const c of t.covers ?? []) m.set(c.txId, (m.get(c.txId) ?? 0) + c.amountCents);
  return m;
}

/**
 * The same transactions with `amountCents` set to your share. Run it on the
 * full list (a reimbursement may be in another month than the dinner), then
 * filter by period. Movements that end up at zero are dropped.
 */
export function withShares(txs: Transaction[]): Transaction[] {
  const covered = coveredById(txs);
  if (covered.size === 0 && !txs.some((t) => t.covers?.length)) return txs;
  const out: Transaction[] = [];
  for (const t of txs) {
    let cents = t.amountCents;
    if (t.type === "expense") cents -= Math.min(cents, covered.get(t.id) ?? 0);
    else if (t.covers?.length) cents -= Math.min(cents, t.covers.reduce((s, c) => s + c.amountCents, 0));
    if (cents > 0) out.push(cents === t.amountCents ? t : { ...t, amountCents: cents });
  }
  return out;
}
