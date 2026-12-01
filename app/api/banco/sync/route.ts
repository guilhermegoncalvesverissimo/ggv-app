import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { syncAll } from "@/lib/banco/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Pull new bank movements now. `?auto=1` (sent when the Wallet opens) skips
 * the call if the last sync was under 30 minutes ago.
 */
export async function POST(req: NextRequest) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  if (req.nextUrl.searchParams.get("auto")) {
    const { data, error } = await sb.from("ggv_bank_links").select("last_sync").limit(1);
    if (error || !data?.length) return NextResponse.json({ skipped: true, added: 0 });
    const last = data[0].last_sync ? new Date(data[0].last_sync).getTime() : 0;
    if (Date.now() - last < 30 * 60_000) return NextResponse.json({ skipped: true, added: 0 });
  }
  try {
    const results = await syncAll(sb);
    const added = results.reduce((s, r) => s + ("added" in r ? (r.added ?? 0) : 0), 0);
    const error = results.find((r) => "error" in r)?.error;
    return NextResponse.json({ added, error, results });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
