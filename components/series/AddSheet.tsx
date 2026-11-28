"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Search } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import type { SearchHit, WatchInput, WatchItem, WatchKind } from "@/lib/series/types";
import { cn } from "@/lib/utils";
import { Poster } from "./Poster";

/** Search films/series and add them; falls back to adding by name. */
export function AddSheet({
  open,
  onClose,
  items,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  items: WatchItem[];
  onAdd: (input: WatchInput) => void;
}) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<WatchKind | "all">("all");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setQ("");
      setResults([]);
      setError(null);
    }
  }

  // Debounced search; only the latest request's answer is shown.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/series/pesquisa?q=${encodeURIComponent(term)}${kind === "all" ? "" : `&kind=${kind}`}`);
        const j = (await r.json()) as { results?: SearchHit[]; error?: string };
        if (id !== reqId.current) return;
        if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
        setResults(j.results ?? []);
        setError(null);
      } catch (e) {
        if (id === reqId.current) setError(e instanceof Error ? e.message : "Erro na pesquisa");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q, kind]);

  const have = new Set(items.map((i) => i.externalId).filter(Boolean));
  const shown = q.trim().length >= 2 ? results : [];

  const addHit = (h: SearchHit) =>
    onAdd({ kind: h.kind, title: h.title, year: h.year, posterUrl: h.posterUrl, externalId: h.externalId, status: "want" });

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="space-y-3">
        <h2 className="px-1 text-lg font-semibold tracking-tight">Adicionar</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nome do filme ou série"
            className="w-full rounded-full bg-canvas-soft/40 py-3 pl-9 pr-3 text-base text-ink outline-none ring-2 ring-transparent focus:bg-card-bg focus:ring-accent"
          />
        </div>
        <div className="flex gap-1.5">
          {([["all", "Tudo"], ["movie", "Filmes"], ["series", "Séries"]] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn("rounded-full px-3 py-1.5 text-sm font-medium", kind === k ? "bg-elevated text-white" : "bg-canvas-soft/60 text-ink")}
            >
              {label}
            </button>
          ))}
          {loading && <Loader2 className="ml-auto h-5 w-5 animate-spin self-center text-muted" />}
        </div>

        {error && <p className="px-1 text-sm text-danger">{error}</p>}

        <ul className="-mx-1 max-h-[50dvh] space-y-1 overflow-y-auto px-1">
          {shown.map((h) => {
            const added = have.has(h.externalId);
            return (
              <li key={h.externalId}>
                <button
                  type="button"
                  disabled={added}
                  onClick={() => addHit(h)}
                  className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-left transition active:bg-canvas-soft/60 disabled:opacity-60"
                >
                  <Poster url={h.posterUrl} kind={h.kind} title={h.title} className="!w-12 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{h.title}</span>
                    <span className="block text-xs text-muted">
                      {[h.kind === "movie" ? "Filme" : "Série", h.year, h.genre].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium",
                      added ? "bg-success/15 text-success" : "bg-elevated text-white"
                    )}
                  >
                    {added ? <><Check className="h-3.5 w-3.5" /> Na lista</> : "Adicionar"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {q.trim().length >= 2 && !loading && (
          <div className="flex gap-2">
            {(["movie", "series"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  onAdd({ kind: k, title: q.trim(), status: "want" });
                  onClose();
                }}
                className="flex-1 rounded-full bg-canvas-soft/60 px-3 py-2.5 text-xs font-medium text-ink"
              >
                Adicionar “{q.trim().slice(0, 18)}” como {k === "movie" ? "filme" : "série"}
              </button>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}
