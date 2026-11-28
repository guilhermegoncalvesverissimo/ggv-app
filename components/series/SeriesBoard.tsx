"use client";

import { useMemo, useState } from "react";
import { Clapperboard, Plus, Star } from "lucide-react";
import { useWatchlist } from "@/lib/series/useWatchlist";
import { STATUS_LABEL, type WatchKind, type WatchStatus } from "@/lib/series/types";
import { cn } from "@/lib/utils";
import { AddSheet } from "./AddSheet";
import { ItemSheet } from "./ItemSheet";
import { Poster } from "./Poster";

export function SeriesBoard() {
  const { items, hydrated, error, add, update, remove } = useWatchlist();
  const [status, setStatus] = useState<WatchStatus>("watching");
  const [kind, setKind] = useState<WatchKind | "all">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<WatchStatus, number> = { want: 0, watching: 0, done: 0 };
    for (const i of items) if (kind === "all" || i.kind === kind) c[i.status]++;
    return c;
  }, [items, kind]);

  const shown = items.filter((i) => i.status === status && (kind === "all" || i.kind === kind));
  const opened = items.find((i) => i.id === openId) ?? null;

  if (!hydrated) {
    return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;
  }

  return (
    <>
      <div className="flex gap-1 rounded-full bg-canvas-soft/60 p-1">
        {(["watching", "want", "done"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={cn("flex-1 rounded-full px-2 py-2 text-sm font-medium transition", status === s ? "bg-elevated text-white" : "text-muted")}
          >
            {STATUS_LABEL[s]}
            {counts[s] > 0 && <span className="ml-1 text-xs opacity-70">{counts[s]}</span>}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5">
        {([["all", "Tudo"], ["series", "Séries"], ["movie", "Filmes"]] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={cn("rounded-full px-3 py-1.5 text-sm font-medium", kind === k ? "bg-ink text-canvas" : "bg-canvas-soft/60 text-ink")}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="card p-4 text-sm text-danger">{error}</div>}

      {shown.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <Clapperboard className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            {items.length === 0
              ? "Junta as séries e filmes que queres ver, os que estás a ver e os que já viste."
              : `Nada em “${STATUS_LABEL[status]}”.`}
          </p>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="rounded-full bg-elevated px-5 py-2.5 text-sm font-medium text-white transition active:scale-95"
          >
            Adicionar
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {shown.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => setOpenId(i.id)}
              className={cn("text-left transition active:scale-[0.97]", i.id.startsWith("temp_") && "opacity-60")}
            >
              <div className="relative">
                <Poster url={i.posterUrl} kind={i.kind} title={i.title} className="shadow-[0_8px_20px_-12px_rgba(15,12,41,0.5)]" />
                {i.kind === "series" && i.status === "watching" && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                    T{i.season ?? 1} · E{i.episode ?? 0}
                  </span>
                )}
                {i.rating && (
                  <span className="absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" /> {i.rating}
                  </span>
                )}
              </div>
              <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-tight text-ink">{i.title}</p>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        aria-label="Adicionar série ou filme"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-[calc(var(--nav-bottom)+5.5rem)] right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-elevated text-white shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)] transition active:scale-95"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      <AddSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        items={items}
        onAdd={(input) => {
          add(input);
          setStatus("want");
        }}
      />
      <ItemSheet item={opened} onClose={() => setOpenId(null)} onUpdate={update} onRemove={remove} />
    </>
  );
}
