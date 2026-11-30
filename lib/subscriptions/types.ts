export type Cycle = "weekly" | "monthly" | "yearly";

export type Subscription = {
  id: string;
  name: string;
  emoji?: string;
  color: string;
  amountCents: number;
  cycle: Cycle;
  /** Next charge, YYYY-MM-DD. Rolled forward automatically once it passes. */
  nextDate?: string;
  accountId?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
};

export type SubscriptionInput = Omit<Subscription, "id" | "createdAt" | "updatedAt">;

export const CYCLE_LABEL: Record<Cycle, string> = { weekly: "semana", monthly: "mês", yearly: "ano" };
export const CYCLE_NAME: Record<Cycle, string> = { weekly: "Semanal", monthly: "Mensal", yearly: "Anual" };

/** What a subscription costs per month, in cents. */
export function monthlyCents(s: Pick<Subscription, "amountCents" | "cycle">): number {
  if (s.cycle === "weekly") return Math.round((s.amountCents * 52) / 12);
  if (s.cycle === "yearly") return Math.round(s.amountCents / 12);
  return s.amountCents;
}

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function toIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The next charge on or after today, stepping the stored date by its cycle. */
export function upcoming(s: Pick<Subscription, "nextDate" | "cycle">, today = new Date()): string | undefined {
  if (!s.nextDate) return undefined;
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const d = parse(s.nextDate);
  const day = d.getDate();
  for (let i = 0; d < t && i < 600; i++) {
    if (s.cycle === "weekly") d.setDate(d.getDate() + 7);
    else {
      // Keep the day of month (31 → end of shorter months).
      const months = s.cycle === "yearly" ? 12 : 1;
      d.setDate(1);
      d.setMonth(d.getMonth() + months);
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, last));
    }
  }
  return toIso(d);
}

export function daysUntil(iso: string, today = new Date()): number {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((parse(iso).getTime() - t.getTime()) / 86_400_000);
}
