import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { type Row, tableMissing, toColumns, toCloth } from "@/lib/roupa/rows";
import type { ClothInput } from "@/lib/roupa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data, error } = await sb.from("ggv_clothes").select("*").order("created_at", { ascending: false });
  if (tableMissing(error?.message)) return NextResponse.json({ clothes: [], note: "storage_not_configured" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ clothes: ((data ?? []) as Row[]).map(toCloth) });
}

export async function POST(req: Request) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  let body: Partial<ClothInput>;
  try {
    body = (await req.json()) as Partial<ClothInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const cols = toColumns(body);
  if (!cols.name) {
    return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
  }
  const { data, error } = await sb.from("ggv_clothes").insert(cols).select().single();
  if (tableMissing(error?.message)) {
    return NextResponse.json({ error: "Falta criar a tabela ggv_clothes (supabase/0022_clothes.sql)" }, { status: 503 });
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ cloth: toCloth(data as Row) }, { status: 201 });
}
