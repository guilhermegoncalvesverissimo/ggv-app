import { categoryById } from "./categories";
import type { Transaction } from "./types";

/*
 * Investments aren't spending: money moved into a position is still yours.
 * Buys (an expense filed under an "Investimento" category, built-in or one
 * you created) leave the expense totals, categories and budgets; money taken
 * back out (income under "Investimento") leaves the income side. They all
 * live on the Investimentos page instead, grouped by asset.
 */
export function isInvestment(t: Pick<Transaction, "category">): boolean {
  if (t.category === "investment") return true;
  const label = categoryById(t.category)?.label ?? "";
  return /invest/i.test(label);
}

/** Without the investment movements: what the expense views should count. */
export const withoutInvestments = (txs: Transaction[]) => txs.filter((t) => !isInvestment(t));

/** The asset a movement belongs to: its own tag, else its note. */
export const assetOf = (t: Pick<Transaction, "asset" | "note">) =>
  (t.asset ?? t.note ?? "").trim() || "Sem nome";

export type AssetValue = { name: string; valueCents?: number; valuedAt?: string; notes?: string };
