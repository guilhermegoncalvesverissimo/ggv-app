import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { eb } from "@/lib/banco/enable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Current bank link (if any) and whether the server is configured. */
export async function GET() {
  const configured = Boolean(process.env.ENABLE_BANKING_APP_ID && process.env.ENABLE_BANKING_PRIVATE_KEY);
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ configured, link: null });
  const { data, error } = await sb.from("ggv_bank_links").select("*").order("created_at", { ascending: false }).limit(1);
  if (error) {
    const missing = /could not find the table|does not exist/i.test(error.message);
    return NextResponse.json({ configured, link: null, missing });
  }
  return NextResponse.json({ configured, link: data?.[0] ?? null });
}

/** Change which Wallet account receives the bank movements. */
export async function PATCH(req: NextRequest) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { walletAccount?: string | null };
  const { error } = await sb.from("ggv_bank_links").update({ wallet_account: body.walletAccount ?? null }).not("id", "is", null);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Forget the link (the bank consent also lapses on its own). */
export async function DELETE() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data } = await sb.from("ggv_bank_links").select("session_id");
  for (const l of data ?? []) {
    try {
      await eb(`/sessions/${encodeURIComponent(l.session_id)}`, { method: "DELETE" });
    } catch {
      /* already gone */
    }
  }
  await sb.from("ggv_bank_links").delete().not("id", "is", null);
  return NextResponse.json({ ok: true });
}
