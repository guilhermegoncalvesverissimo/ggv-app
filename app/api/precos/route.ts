import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 0;

type Prices = { btcEur: number | null; usdcEur: number | null; at: string; source?: string };

async function kraken(): Promise<Prices | null> {
  const r = await fetch("https://api.kraken.com/0/public/Ticker?pair=XBTEUR,USDCEUR", { next: { revalidate: 120 } });
  if (!r.ok) return null;
  const j = (await r.json()) as { error?: string[]; result?: Record<string, { c: [string, string] }> };
  if (!j.result || j.error?.length) return null;
  const pick = (re: RegExp) => {
    const k = Object.keys(j.result!).find((x) => re.test(x));
    const v = k ? Number(j.result![k].c[0]) : NaN;
    return Number.isFinite(v) && v > 0 ? v : null;
  };
  const btcEur = pick(/XBT.*EUR|BTC.*EUR/);
  const usdcEur = pick(/^USDC.*EUR/);
  return btcEur ? { btcEur, usdcEur, at: new Date().toISOString(), source: "Kraken" } : null;
}

async function coingecko(): Promise<Prices | null> {
  const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,usd-coin&vs_currencies=eur", {
    next: { revalidate: 120 },
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { bitcoin?: { eur?: number }; "usd-coin"?: { eur?: number } };
  const btcEur = j.bitcoin?.eur ?? null;
  return btcEur ? { btcEur, usdcEur: j["usd-coin"]?.eur ?? null, at: new Date().toISOString(), source: "CoinGecko" } : null;
}

/** BTC and USDC in €, for the loan page (cached ~2 min). */
export async function GET() {
  for (const get of [kraken, coingecko]) {
    try {
      const p = await get();
      if (p) {
        // USDC sits at ~1 USD; if a source lacks it, fill from the other.
        if (p.usdcEur === null) p.usdcEur = (await coingecko().catch(() => null))?.usdcEur ?? null;
        return NextResponse.json(p);
      }
    } catch {
      /* next source */
    }
  }
  return NextResponse.json({ btcEur: null, usdcEur: null, at: new Date().toISOString() });
}
