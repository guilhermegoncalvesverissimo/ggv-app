import type { Subscription, SubscriptionInput } from "./types";

export type Row = {
  id: string;
  name: string;
  emoji: string | null;
  color: string;
  amount_cents: number;
  cycle: Subscription["cycle"];
  next_date: string | null;
  account_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function toSub(r: Row): Subscription {
  return {
    id: r.id,
    name: r.name,
    emoji: r.emoji ?? undefined,
    color: r.color,
    amountCents: r.amount_cents,
    cycle: r.cycle,
    nextDate: r.next_date ?? undefined,
    accountId: r.account_id ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
    updatedAt: new Date(r.updated_at).getTime(),
  };
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function toColumns(b: Partial<SubscriptionInput>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if ("name" in b) o.name = text(b.name);
  if ("emoji" in b) o.emoji = text(b.emoji);
  if (typeof b.color === "string" && b.color) o.color = b.color;
  if (typeof b.amountCents === "number" && Number.isFinite(b.amountCents) && b.amountCents >= 0)
    o.amount_cents = Math.round(b.amountCents);
  if (b.cycle === "weekly" || b.cycle === "monthly" || b.cycle === "yearly") o.cycle = b.cycle;
  if ("nextDate" in b) o.next_date = typeof b.nextDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.nextDate) ? b.nextDate : null;
  if ("accountId" in b) o.account_id = text(b.accountId);
  if ("notes" in b) o.notes = text(b.notes);
  return o;
}

export const tableMissing = (msg?: string) => !!msg && /could not find the table|does not exist/i.test(msg);
