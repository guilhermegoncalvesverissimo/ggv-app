import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { addPhoto } from "@/lib/photos/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Upload one photo (full + thumb, already compressed by the client). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  return addPhoto(sb, { table: "ggv_projects", prefix: "projects", id, sqlFile: "supabase/0014_project_photos.sql" }, req);
}
