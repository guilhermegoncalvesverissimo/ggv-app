import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { removePhoto } from "@/lib/photos/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ encounterId: string; photoId: string }> }
) {
  const { encounterId, photoId } = await params;
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });
  return removePhoto(sb, "encounters", encounterId, photoId, false);
}
