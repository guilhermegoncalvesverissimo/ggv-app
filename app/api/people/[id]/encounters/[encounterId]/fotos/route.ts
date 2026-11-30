import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { addPhoto } from "@/lib/photos/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ encounterId: string }> }) {
  const { encounterId } = await params;
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  return addPhoto(
    sb,
    { table: "encounters", prefix: "encounters", id: encounterId, sqlFile: "supabase/0016_encounter_details.sql", touch: false },
    req
  );
}
