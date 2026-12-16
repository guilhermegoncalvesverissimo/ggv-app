import { assetOf, isInvestment, type AssetValue } from "./invest";
import type { Transaction } from "./types";

export type Position = {
  name: string;
  /** Buys minus withdrawals. */
  investedCents: number;
  boughtCents: number;
  withdrawnCents: number;
  buys: Transaction[];
  withdrawals: Transaction[];
  valueCents?: number;
  valuedAt?: string;
};

const k = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Investment movements grouped by asset, with the values you gave each. */
export function positions(txs: Transaction[], values: AssetValue[]): Position[] {
  const m = new Map<string, Position>();
  for (const t of txs) {
    if (!isInvestment(t)) continue;
    const name = assetOf(t);
    const p =
      m.get(k(name)) ?? { name, investedCents: 0, boughtCents: 0, withdrawnCents: 0, buys: [], withdrawals: [] };
    if (t.type === "expense") {
      p.boughtCents += t.amountCents;
      p.buys.push(t);
    } else {
      p.withdrawnCents += t.amountCents;
      p.withdrawals.push(t);
    }
    p.investedCents = p.boughtCents - p.withdrawnCents;
    m.set(k(name), p);
  }
  for (const v of values) {
    const p = m.get(k(v.name));
    if (p) {
      p.valueCents = v.valueCents;
      p.valuedAt = v.valuedAt;
    }
  }
  const byDate = (a: Transaction, b: Transaction) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0);
  return [...m.values()]
    .map((p) => ({ ...p, buys: p.buys.sort(byDate), withdrawals: p.withdrawals.sort(byDate) }))
    .sort((a, b) => b.investedCents - a.investedCents);
}

export function totals(ps: Position[]) {
  const invested = ps.reduce((s, p) => s + p.investedCents, 0);
  const valued = ps.filter((p) => p.valueCents != null);
  // Positions without a value count at cost, so the total stays comparable.
  const value = ps.reduce((s, p) => s + (p.valueCents ?? p.investedCents), 0);
  return { invested, value, gain: value - invested, valuedCount: valued.length };
}
