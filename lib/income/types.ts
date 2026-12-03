import type { Cycle } from "@/lib/subscriptions/types";
import type { Transaction } from "@/lib/wallet/types";

export type { Cycle };
export { CYCLE_LABEL, CYCLE_NAME, monthlyCents } from "@/lib/subscriptions/types";

export type IncomeSource = {
  id: string;
  name: string;
  emoji?: string;
  color: string;
  /** Net amount received each cycle. */
  amountCents: number;
  cycle: Cycle;
  /** Day of the month it usually arrives (monthly only). */
  payDay?: number;
  /** Text that appears on the bank movement, to spot it in the Wallet. */
  match?: string;
  accountId?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
};

export type IncomeInput = Omit<IncomeSource, "id" | "createdAt" | "updatedAt">;

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Income movements this month that belong to the source: the note contains
 * its "texto no extrato" (or, without one, its name).
 */
export function receivedThisMonth(src: IncomeSource, txs: Transaction[], today = new Date()) {
  const key = norm((src.match || src.name).trim());
  if (!key) return [];
  const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  return txs.filter((t) => t.type === "income" && t.date.startsWith(ym) && norm(t.note ?? "").includes(key));
}
