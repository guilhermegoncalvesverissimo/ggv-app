import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { type Row, tableMissing, toColumns, toItem } from "@/lib/series/rows";
import type { WatchInput } from "@/lib/series/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data, error } = await sb.from("ggv_watchlist").select("*").order("updated_at", { ascending: false });
  if (tableMissing(error?.message)) return NextResponse.json({ items: [], note: "storage_not_configured" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: ((data ?? []) as Row[]).map(toItem) });
}

export async function POST(req: Request) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  let body: Partial<WatchInput>;
  try {
    body = (await req.json()) as Partial<WatchInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const cols = toColumns(body);
  if (!cols.title || !cols.kind) return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
  const { data, error } = await sb.from("ggv_watchlist").insert(cols).select().single();
  if (tableMissing(error?.message)) {
    return NextResponse.json({ error: "Falta criar a tabela ggv_watchlist (supabase/0013_watchlist.sql)" }, { status: 503 });
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: toItem(data as Row) }, { status: 201 });
}
