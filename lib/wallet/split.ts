import type { Transaction } from "./types";

/*
 * Splits made before the app kept the link between parts: a bank movement
 * plus parts typed in later by "Dividir", same day, account, type and note
 * (a part's note may carry a detail first: "Cerveja · Coinbase").
 */
const base = (n?: string) => (n ?? "").split(" · ").pop()!.trim().toLowerCase();

export function findOldSplits(all: Transaction[]): { root: string; parts: string[] }[] {
  const linked = new Set(all.map((t) => t.splitOf).filter(Boolean) as string[]);
  const free = all.filter((t) => !t.splitOf && !linked.has(t.id) && !t.mergedIds?.length && base(t.note));
  const groups = new Map<string, Transaction[]>();
  for (const t of free) {
    const k = `${t.date}|${t.accountId}|${t.type}|${base(t.note)}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const out: { root: string; parts: string[] }[] = [];
  for (const g of groups.values()) {
    const roots = g.filter((t) => t.fromBank);
    if (roots.length !== 1) continue;
    const root = roots[0];
    const parts = g.filter((t) => !t.fromBank && t.createdAt > root.createdAt);
    if (parts.length) out.push({ root: root.id, parts: parts.map((t) => t.id) });
  }
  return out;
}
