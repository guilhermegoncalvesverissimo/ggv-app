import type { PreparedPhoto } from "@/lib/viagens/photos";
import type { TripPhoto } from "@/lib/viagens/types";

/** Client side of the photo routes (/api/<thing>/<id>/fotos). */

export type Photo = TripPhoto;

function bounce() {
  window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
}

export async function uploadPhoto(endpoint: string, photo: PreparedPhoto): Promise<Photo> {
  const form = new FormData();
  form.append("full", photo.full, "full.jpg");
  form.append("thumb", photo.thumb, "thumb.jpg");
  form.append("width", String(photo.width));
  form.append("height", String(photo.height));
  // No JSON content-type here: the browser sets the multipart boundary.
  const r = await fetch(endpoint, { method: "POST", credentials: "same-origin", body: form });
  if (r.status === 401) {
    bounce();
    throw new Error("Unauthorized");
  }
  const j = (await r.json().catch(() => ({}))) as { photo?: Photo; error?: string };
  if (!r.ok || !j.photo) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j.photo;
}

export async function deletePhoto(endpoint: string): Promise<void> {
  const r = await fetch(endpoint, { method: "DELETE", credentials: "same-origin" });
  if (r.status === 401) bounce();
  if (!r.ok) {
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Error(j.error ?? `HTTP ${r.status}`);
  }
}
