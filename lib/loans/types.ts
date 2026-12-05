export type CollateralEvent = {
  id: string;
  date: string; // YYYY-MM-DD
  kind: "deposit" | "withdraw";
  /** Amount of the collateral asset (e.g. BTC). */
  amount: number;
  /** Its value in € on that day. */
  eur?: number;
};

export type Loan = {
  id: string;
  name: string;
  platform?: string;
  borrowedAsset: string;
  /** Amount borrowed, in the borrowed asset. */
  principal: number;
  principalEur?: number;
  startDate: string;
  /** Debt as last read in the platform, in the borrowed asset. */
  debt: number;
  debtDate: string;
  /** Yearly rate (0.15 = 15%). When empty it's worked out from the debt growth. */
  apr?: number;
  collateralAsset: string;
  marginLtv: number;
  liquidationLtv: number;
  events: CollateralEvent[];
  notes?: string;
  createdAt: number;
  updatedAt: number;
};

export type LoanInput = Omit<Loan, "id" | "createdAt" | "updatedAt">;

export type Prices = { btcEur: number | null; usdcEur: number | null; at?: string };

const DAY = 86_400_000;
const days = (from: string, to: string | Date) =>
  ((typeof to === "string" ? new Date(to) : to).getTime() - new Date(from).getTime()) / DAY;

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Rate implied by how the debt grew since the start (compound, per year). */
export function impliedApr(l: Pick<Loan, "principal" | "debt" | "startDate" | "debtDate">): number | null {
  const d = days(l.startDate, l.debtDate);
  if (d < 30 || l.principal <= 0 || l.debt <= l.principal) return null;
  return Math.pow(l.debt / l.principal, 365 / d) - 1;
}

export function analyse(l: Loan, prices: Prices, now = new Date()) {
  const apr = l.apr ?? impliedApr(l) ?? 0;
  const sorted = [...l.events].sort((a, b) => a.date.localeCompare(b.date));
  const collateral = sorted.reduce((s, e) => s + (e.kind === "deposit" ? e.amount : -e.amount), 0);

  // The platform keeps adding interest; carry the last reading forward.
  const nowIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const since = Math.max(0, Math.round(days(l.debtDate, nowIso)));
  const debtNow = l.debt * Math.pow(1 + apr, since / 365);
  const estimated = since >= 1 && apr > 0;

  const usdc = prices.usdcEur;
  const btc = prices.btcEur;
  const debtEur = usdc ? debtNow * usdc : null;
  const collateralEur = btc ? collateral * btc : null;
  const ltv = debtEur !== null && collateralEur ? debtEur / collateralEur : null;
  const priceAt = (pct: number) => (debtEur !== null && collateral > 0 ? debtEur / ((pct / 100) * collateral) : null);

  const interest = debtNow - l.principal;
  const monthlyInterest = debtNow * (Math.pow(1 + apr, 1 / 12) - 1);

  // Everything after the first deposit was added to keep the LTV down.
  const firstDeposit = sorted.find((e) => e.kind === "deposit");
  const topUps = sorted.filter((e) => e.kind === "deposit" && e !== firstDeposit);
  const topUpAmount = topUps.reduce((s, e) => s + e.amount, 0);
  const topUpEur = topUps.reduce((s, e) => s + (e.eur ?? 0), 0);
  const depositedEur = sorted.reduce((s, e) => s + (e.kind === "deposit" ? (e.eur ?? 0) : -(e.eur ?? 0)), 0);

  return {
    apr,
    aprIsImplied: l.apr == null,
    collateral,
    debtNow,
    estimated,
    debtEur,
    collateralEur,
    equityEur: debtEur !== null && collateralEur !== null ? collateralEur - debtEur : null,
    ltv,
    marginPrice: priceAt(l.marginLtv),
    liquidationPrice: priceAt(l.liquidationLtv),
    interest,
    interestEur: usdc ? interest * usdc : null,
    monthlyInterest,
    monthlyInterestEur: usdc ? monthlyInterest * usdc : null,
    yearlyInterestEur: usdc ? debtNow * apr * usdc : null,
    topUps,
    topUpAmount,
    topUpEur,
    depositedEur,
    /** What the collateral lost (or gained) versus its value when deposited. */
    collateralChangeEur: collateralEur !== null ? collateralEur - depositedEur : null,
    sorted,
  };
}

export function ltvTone(ltv: number | null, l: Pick<Loan, "marginLtv" | "liquidationLtv">): "ok" | "warn" | "danger" | null {
  if (ltv === null) return null;
  const pct = ltv * 100;
  if (pct >= l.marginLtv) return "danger";
  if (pct >= l.marginLtv - 5) return "warn";
  return "ok";
}

export const parseDecimal = (s: string) => {
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export const fmtAsset = (n: number, max = 8) =>
  n.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: max });

export const fmtEur = (n: number | null | undefined, noCents = false) =>
  n == null
    ? "-"
    : n.toLocaleString("pt-PT", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: noCents ? 0 : 2,
        maximumFractionDigits: noCents ? 0 : 2,
      });

export const fmtPct = (n: number | null | undefined, digits = 1) =>
  n == null ? "-" : `${(n * 100).toLocaleString("pt-PT", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
