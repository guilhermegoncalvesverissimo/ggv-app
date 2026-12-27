import type { Transaction } from "./types";

/*
 * Merged transactions. Several movements joined into one (three card
 * payments at the same place, say): the one they joined keeps its row and
 * the others point at it with `mergedInto`. They stay in the database (with
 * their bank id, so the sync doesn't bring them back) but the app only shows
 * the main one, with the amounts added up.
 */

/** The transactions as the app shows them: merged ones folded into their main one. */
export function applyMerges(raw: Transaction[]): Transaction[] {
  const ids = new Set(raw.map((t) => t.id));
  // A pointer to a row that's gone counts as not merged.
  const kids = new Map<string, Transaction[]>();
  for (const t of raw)
    if (t.mergedInto && ids.has(t.mergedInto) && t.mergedInto !== t.id)
      kids.set(t.mergedInto, [...(kids.get(t.mergedInto) ?? []), t]);
  if (kids.size === 0) return raw;

  const parentOf = new Map<string, string>();
  for (const [p, ks] of kids) for (const k of ks) parentOf.set(k.id, p);

  const out: Transaction[] = [];
  for (const t of raw) {
    if (parentOf.has(t.id)) continue;
    const ks = kids.get(t.id);
    let view = t;
    if (ks) {
      // Same-type ones add up, the other type takes away.
      const signed = ks.reduce((s, k) => s + (k.type === t.type ? k.amountCents : -k.amountCents), t.amountCents);
      view = {
        ...t,
        amountCents: Math.max(0, signed),
        mergedIds: ks.map((k) => k.id),
        mergedItems: ks,
        mergedOwnCents: t.amountCents,
      };
    }
    // A reimbursement pointing at a merged one now points at its main one.
    if (view.covers?.some((c) => parentOf.has(c.txId)))
      view = { ...view, covers: view.covers.map((c) => ({ ...c, txId: parentOf.get(c.txId) ?? c.txId })) };
    out.push(view);
  }
  return out;
}

/** The main transaction's own share of a merged total (what's stored on its row). */
export function ownAmount(raw: Transaction[], parent: Transaction, totalCents: number): number {
  const ks = raw.filter((k) => k.mergedInto === parent.id);
  const rest = ks.reduce((s, k) => s + (k.type === parent.type ? k.amountCents : -k.amountCents), 0);
  return Math.max(0, totalCents - rest);
}
