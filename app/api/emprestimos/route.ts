import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { type Row, tableMissing, toColumns, toLoan } from "@/lib/loans/rows";
import type { LoanInput } from "@/lib/loans/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data, error } = await sb.from("ggv_loans").select("*").order("created_at", { ascending: true });
  if (tableMissing(error?.message)) return NextResponse.json({ loans: [], note: "storage_not_configured" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ loans: ((data ?? []) as Row[]).map(toLoan) });
}

export async function POST(req: Request) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  let body: Partial<LoanInput>;
  try {
    body = (await req.json()) as Partial<LoanInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const cols = toColumns(body);
  if (!cols.name || cols.principal === undefined || cols.debt === undefined || !cols.start_date || !cols.debt_date) {
    return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
  }
  const { data, error } = await sb.from("ggv_loans").insert(cols).select().single();
  if (tableMissing(error?.message)) {
    return NextResponse.json({ error: "Falta criar a tabela ggv_loans (supabase/0021_loans.sql)" }, { status: 503 });
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ loan: toLoan(data as Row) }, { status: 201 });
}
