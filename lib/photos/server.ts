import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localId } from "@/lib/viagens/types";

/**
 * Photos attached to a row (trips, projects): files in the private
 * PHOTO_BUCKET, list in the row's `photos` jsonb column. Server-only.
 */

export const PHOTO_BUCKET = "ggv-trips"; // historical name; holds every app photo

export type StoredPhoto = {
  id: string;
  path: string;
  thumbPath: string;
  width: number;
  height: number;
  createdAt: number;
};

const MAX_BYTES = 4 * 1024 * 1024;

export async function addPhoto(
  sb: SupabaseClient,
  opts: { table: string; prefix: string; id: string; sqlFile: string; touch?: boolean },
  req: Request
) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form" }, { status: 400 });
  }
  const full = form.get("full");
  const thumb = form.get("thumb");
  if (!(full instanceof Blob) || !(thumb instanceof Blob)) {
    return NextResponse.json({ error: "Missing files" }, { status: 400 });
  }
  if (full.size > MAX_BYTES || thumb.size > MAX_BYTES) {
    return NextResponse.json({ error: "Foto demasiado grande" }, { status: 413 });
  }

  const { data: row, error: readErr } = await sb.from(opts.table).select("photos").eq("id", opts.id).single();
  if (readErr || !row) {
    const missingColumn = /photos/i.test(readErr?.message ?? "");
    return NextResponse.json(
      { error: missingColumn ? `Falta preparar as fotos na base de dados (${opts.sqlFile})` : "Não encontrado" },
      { status: missingColumn ? 503 : 404 }
    );
  }

  const photoId = localId("f");
  const base = `${opts.prefix}/${opts.id}/${photoId}`;
  const up = { contentType: "image/jpeg", upsert: false };
  const r1 = await sb.storage.from(PHOTO_BUCKET).upload(`${base}.jpg`, full, up);
  const r2 = r1.error ? null : await sb.storage.from(PHOTO_BUCKET).upload(`${base}_t.jpg`, thumb, up);
  const upErr = r1.error ?? r2?.error;
  if (upErr) {
    await sb.storage.from(PHOTO_BUCKET).remove([`${base}.jpg`]);
    const noBucket = /bucket not found/i.test(upErr.message);
    return NextResponse.json(
      { error: noBucket ? `Falta criar o bucket de fotos (supabase/0011_trip_photos.sql)` : upErr.message },
      { status: noBucket ? 503 : 500 }
    );
  }

  const photo: StoredPhoto = {
    id: photoId,
    path: `${base}.jpg`,
    thumbPath: `${base}_t.jpg`,
    width: Number(form.get("width")) || 0,
    height: Number(form.get("height")) || 0,
    createdAt: Date.now(),
  };
  const photos = [...((row.photos as StoredPhoto[] | null) ?? []), photo];
  const { error } = await sb
    .from(opts.table)
    .update({ photos, ...(opts.touch === false ? {} : { updated_at: new Date().toISOString() }) })
    .eq("id", opts.id);
  if (error) {
    await sb.storage.from(PHOTO_BUCKET).remove([photo.path, photo.thumbPath]);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ photo }, { status: 201 });
}

export async function removePhoto(sb: SupabaseClient, table: string, id: string, photoId: string, touch = true) {
  const { data: row, error: readErr } = await sb.from(table).select("photos").eq("id", id).single();
  if (readErr || !row) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
  const all = (row.photos as StoredPhoto[] | null) ?? [];
  const target = all.find((p) => p.id === photoId);
  if (!target) return NextResponse.json({ ok: true });
  const { error } = await sb
    .from(table)
    .update({ photos: all.filter((p) => p.id !== photoId), ...(touch ? { updated_at: new Date().toISOString() } : {}) })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // Best effort: a leftover file is harmless, a dangling entry isn't.
  await sb.storage.from(PHOTO_BUCKET).remove([target.path, target.thumbPath]);
  return NextResponse.json({ ok: true });
}

/** Paths are `<trips|projects|encounters>/<uuid>/<photo id>[_t].jpg`. */
export const VALID_PHOTO_PATH = /^(trips|projects|encounters)\/[0-9a-f-]{36}\/[a-z0-9_]+\.jpg$/i;
