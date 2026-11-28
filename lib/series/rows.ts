import type { WatchInput, WatchItem } from "./types";

export type Row = {
  id: string;
  kind: WatchItem["kind"];
  title: string;
  year: number | null;
  poster_url: string | null;
  external_id: string | null;
  status: WatchItem["status"];
  rating: number | null;
  season: number | null;
  episode: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function toItem(r: Row): WatchItem {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    year: r.year ?? undefined,
    posterUrl: r.poster_url ?? undefined,
    externalId: r.external_id ?? undefined,
    status: r.status,
    rating: r.rating ?? undefined,
    season: r.season ?? undefined,
    episode: r.episode ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
    updatedAt: new Date(r.updated_at).getTime(),
  };
}

const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Maps the fields present in `body` to columns. Unknown keys are ignored. */
export function toColumns(body: Partial<WatchInput>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (body.kind === "movie" || body.kind === "series") out.kind = body.kind;
  if ("title" in body) out.title = text(body.title);
  if ("year" in body) out.year = int(body.year, 1870, 2100);
  if ("posterUrl" in body) out.poster_url = typeof body.posterUrl === "string" && /^https:\/\//.test(body.posterUrl) ? body.posterUrl : null;
  if ("externalId" in body) out.external_id = text(body.externalId);
  if (body.status === "want" || body.status === "watching" || body.status === "done") out.status = body.status;
  if ("rating" in body) out.rating = int(body.rating, 1, 5);
  if ("season" in body) out.season = int(body.season, 0, 999);
  if ("episode" in body) out.episode = int(body.episode, 0, 9999);
  if ("notes" in body) out.notes = text(body.notes);
  return out;
}

export const tableMissing = (msg?: string) => !!msg && /could not find the table|does not exist/i.test(msg);
