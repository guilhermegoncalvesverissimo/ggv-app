import type { CollateralEvent, Loan, LoanInput } from "./types";

export type Row = {
  id: string;
  name: string;
  platform: string | null;
  borrowed_asset: string;
  principal: number;
  principal_eur: number | null;
  start_date: string;
  debt: number;
  debt_date: string;
  apr: number | null;
  collateral_asset: string;
  margin_ltv: number;
  liquidation_ltv: number;
  events: CollateralEvent[] | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function toLoan(r: Row): Loan {
  return {
    id: r.id,
    name: r.name,
    platform: r.platform ?? undefined,
    borrowedAsset: r.borrowed_asset,
    principal: r.principal,
    principalEur: r.principal_eur ?? undefined,
    startDate: r.start_date,
    debt: r.debt,
    debtDate: r.debt_date,
    apr: r.apr ?? undefined,
    collateralAsset: r.collateral_asset,
    marginLtv: r.margin_ltv,
    liquidationLtv: r.liquidation_ltv,
    events: Array.isArray(r.events) ? r.events : [],
    notes: r.notes ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
    updatedAt: new Date(r.updated_at).getTime(),
  };
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function cleanEvents(v: unknown): CollateralEvent[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v
    .filter((e): e is CollateralEvent => !!e && typeof e === "object")
    .map((e) => ({
      id: typeof e.id === "string" && e.id ? e.id : crypto.randomUUID(),
      date: typeof e.date === "string" && ISO.test(e.date) ? e.date : new Date().toISOString().slice(0, 10),
      kind: e.kind === "withdraw" ? ("withdraw" as const) : ("deposit" as const),
      amount: num(e.amount) ?? 0,
      ...(num(e.eur) !== undefined ? { eur: num(e.eur) } : {}),
    }))
    .filter((e) => e.amount > 0);
}

export function toColumns(b: Partial<LoanInput>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if ("name" in b) o.name = text(b.name);
  if ("platform" in b) o.platform = text(b.platform);
  if ("borrowedAsset" in b) o.borrowed_asset = text(b.borrowedAsset) ?? "USDC";
  if (num(b.principal) !== undefined) o.principal = b.principal;
  if ("principalEur" in b) o.principal_eur = num(b.principalEur) ?? null;
  if (typeof b.startDate === "string" && ISO.test(b.startDate)) o.start_date = b.startDate;
  if (num(b.debt) !== undefined) o.debt = b.debt;
  if (typeof b.debtDate === "string" && ISO.test(b.debtDate)) o.debt_date = b.debtDate;
  if ("apr" in b) o.apr = num(b.apr) ?? null;
  if ("collateralAsset" in b) o.collateral_asset = text(b.collateralAsset) ?? "BTC";
  if (num(b.marginLtv) !== undefined) o.margin_ltv = b.marginLtv;
  if (num(b.liquidationLtv) !== undefined) o.liquidation_ltv = b.liquidationLtv;
  const ev = cleanEvents(b.events);
  if (ev) o.events = ev;
  if ("notes" in b) o.notes = text(b.notes);
  return o;
}

export const tableMissing = (msg?: string) => !!msg && /could not find the table|does not exist/i.test(msg);
