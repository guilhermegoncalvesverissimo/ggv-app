import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Last Apple Pay shortcut calls (session-protected). */
export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data, error } = await sb
    .from("ggv_hook_log")
    .select("at, status, message, body")
    .order("at", { ascending: false })
    .limit(15);
  if (error) {
    const missing = /could not find the table|does not exist/i.test(error.message);
    return NextResponse.json({ entries: [], missing });
  }
  return NextResponse.json({ entries: data ?? [] });
}
