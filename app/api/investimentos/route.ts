import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const missing = (m?: string) => !!m && /could not find the table|does not exist/i.test(m);

type Row = { name: string; value_cents: number | null; valued_at: string | null; notes: string | null };

/** Current value of each asset (position). */
export async function GET() {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const { data, error } = await sb.from("ggv_assets").select("name, value_cents, valued_at, notes");
  if (missing(error?.message)) return NextResponse.json({ assets: [], missing: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({
    assets: ((data ?? []) as Row[]).map((r) => ({
      name: r.name,
      valueCents: r.value_cents ?? undefined,
      valuedAt: r.valued_at ?? undefined,
      notes: r.notes ?? undefined,
    })),
  });
}

/** Sets an asset's current value: { name, valueCents | null, notes? }. */
export async function PUT(req: Request) {
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { name?: string; valueCents?: number | null; notes?: string };
  const name = b.name?.trim().slice(0, 80);
  if (!name) return NextResponse.json({ error: "Missing name" }, { status: 400 });
  const v = typeof b.valueCents === "number" && Number.isFinite(b.valueCents) && b.valueCents >= 0 ? Math.round(b.valueCents) : null;
  const { error } = await sb.from("ggv_assets").upsert(
    {
      name,
      value_cents: v,
      valued_at: v === null ? null : new Date().toISOString(),
      ...("notes" in b ? { notes: b.notes?.trim() || null } : {}),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "name" }
  );
  if (missing(error?.message))
    return NextResponse.json({ error: "Falta correr o SQL supabase/0025_investments.sql" }, { status: 503 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
