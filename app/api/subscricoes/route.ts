import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { type Row, tableMissing, toColumns, toSub } from "@/lib/subscriptions/rows";
import type { SubscriptionInput } from "@/lib/subscriptions/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data, error } = await sb.from("ggv_subscriptions").select("*").order("created_at", { ascending: true });
  if (tableMissing(error?.message)) return NextResponse.json({ subscriptions: [], note: "storage_not_configured" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ subscriptions: ((data ?? []) as Row[]).map(toSub) });
}

export async function POST(req: Request) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  let body: Partial<SubscriptionInput>;
  try {
    body = (await req.json()) as Partial<SubscriptionInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const cols = toColumns(body);
  if (!cols.name || !cols.color || cols.amount_cents === undefined) {
    return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
  }
  const { data, error } = await sb.from("ggv_subscriptions").insert(cols).select().single();
  if (tableMissing(error?.message)) {
    return NextResponse.json({ error: "Falta criar a tabela ggv_subscriptions (supabase/0017_subscriptions.sql)" }, { status: 503 });
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ subscription: toSub(data as Row) }, { status: 201 });
}
