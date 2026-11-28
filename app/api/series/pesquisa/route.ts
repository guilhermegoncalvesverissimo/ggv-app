import { NextResponse } from "next/server";
import type { SearchHit } from "@/lib/series/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Title search, free and keyless: films from the iTunes Store (Portuguese
 * titles and posters), series from TVMaze. Each source fails on its own, so
 * one being down still returns the other.
 */

type ItunesResult = {
  trackId: number;
  trackName: string;
  releaseDate?: string;
  artworkUrl100?: string;
  primaryGenreName?: string;
};
type TvmazeResult = {
  show: {
    id: number;
    name: string;
    premiered?: string | null;
    image?: { medium?: string; original?: string } | null;
    genres?: string[];
  };
};

const year = (d?: string | null) => (d ? Number(d.slice(0, 4)) || undefined : undefined);
const https = (u?: string) => (u ? u.replace(/^http:/, "https:") : undefined);

async function movies(q: string): Promise<SearchHit[]> {
  const url = `https://itunes.apple.com/search?media=movie&entity=movie&country=PT&lang=pt_pt&limit=12&term=${encodeURIComponent(q)}`;
  const r = await fetch(url, { cache: "no-store" });
  const j = (await r.json()) as { results?: ItunesResult[] };
  return (j.results ?? []).map((m) => ({
    kind: "movie",
    externalId: `itunes:${m.trackId}`,
    title: m.trackName,
    year: year(m.releaseDate),
    // iTunes serves any size by rewriting the URL; 600 px is plenty.
    posterUrl: https(m.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/600x900bb.")),
    genre: m.primaryGenreName,
  }));
}

async function series(q: string): Promise<SearchHit[]> {
  const r = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`, { cache: "no-store" });
  const j = (await r.json()) as TvmazeResult[];
  return (Array.isArray(j) ? j : []).slice(0, 12).map(({ show }) => ({
    kind: "series",
    externalId: `tvmaze:${show.id}`,
    title: show.name,
    year: year(show.premiered),
    posterUrl: https(show.image?.medium ?? show.image?.original),
    genre: show.genres?.[0],
  }));
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim();
  const kind = sp.get("kind");
  if (q.length < 2) return NextResponse.json({ results: [] });

  const jobs: Promise<SearchHit[]>[] = [];
  if (kind !== "series") jobs.push(movies(q));
  if (kind !== "movie") jobs.push(series(q));
  const settled = await Promise.allSettled(jobs);
  const results = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  if (results.length === 0 && settled.every((s) => s.status === "rejected")) {
    return NextResponse.json({ error: "A pesquisa não respondeu. Podes adicionar à mão." }, { status: 502 });
  }
  return NextResponse.json({ results });
}
