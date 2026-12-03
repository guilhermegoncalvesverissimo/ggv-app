import type { IncomeInput, IncomeSource } from "./types";

export type Row = {
  id: string;
  name: string;
  emoji: string | null;
  color: string;
  amount_cents: number;
  cycle: IncomeSource["cycle"];
  pay_day: number | null;
  match: string | null;
  account_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function toSource(r: Row): IncomeSource {
  return {
    id: r.id,
    name: r.name,
    emoji: r.emoji ?? undefined,
    color: r.color,
    amountCents: r.amount_cents,
    cycle: r.cycle,
    payDay: r.pay_day ?? undefined,
    match: r.match ?? undefined,
    accountId: r.account_id ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
    updatedAt: new Date(r.updated_at).getTime(),
  };
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function toColumns(b: Partial<IncomeInput>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if ("name" in b) o.name = text(b.name);
  if ("emoji" in b) o.emoji = text(b.emoji);
  if (typeof b.color === "string" && b.color) o.color = b.color;
  if (typeof b.amountCents === "number" && Number.isFinite(b.amountCents) && b.amountCents >= 0)
    o.amount_cents = Math.round(b.amountCents);
  if (b.cycle === "weekly" || b.cycle === "monthly" || b.cycle === "yearly") o.cycle = b.cycle;
  if ("payDay" in b)
    o.pay_day = typeof b.payDay === "number" && b.payDay >= 1 && b.payDay <= 31 ? Math.round(b.payDay) : null;
  if ("match" in b) o.match = text(b.match);
  if ("accountId" in b) o.account_id = text(b.accountId);
  if ("notes" in b) o.notes = text(b.notes);
  return o;
}

export const tableMissing = (msg?: string) => !!msg && /could not find the table|does not exist/i.test(msg);
