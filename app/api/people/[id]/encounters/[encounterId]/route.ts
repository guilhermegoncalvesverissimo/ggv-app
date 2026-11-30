import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH an encounter's notes: { notes }. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; encounterId: string }> }
) {
  const { id, encounterId } = await params;
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  let body: { notes?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const notes = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 4000) : null;
  const { error } = await sb.from("encounters").update({ notes }).eq("id", encounterId).eq("person_id", id);
  if (error) {
    const missing = /notes/i.test(error.message);
    return NextResponse.json(
      { error: missing ? "Falta preparar os encontros na base de dados (supabase/0016_encounter_details.sql)" : error.message },
      { status: missing ? 503 : 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
