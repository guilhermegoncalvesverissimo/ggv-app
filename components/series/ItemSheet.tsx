"use client";

import { useState } from "react";
import { Minus, Plus, Star } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { DeleteRow } from "@/components/viagens/fields";
import { STATUS_LABEL, type WatchInput, type WatchItem } from "@/lib/series/types";
import { cn } from "@/lib/utils";
import { Poster } from "./Poster";

/** Status, rating, series progress and notes for one title. Saves as you go. */
export function ItemSheet({
  item,
  onClose,
  onUpdate,
  onRemove,
}: {
  item: WatchItem | null;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<WatchInput>) => void;
  onRemove: (id: string) => void;
}) {
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((item?.id ?? null) !== lastId) {
    setLastId(item?.id ?? null);
    setNotes(item?.notes ?? "");
    setConfirm(false);
  }

  const close = () => {
    if (item && notes.trim() !== (item.notes ?? "")) onUpdate(item.id, { notes: notes.trim() || undefined });
    onClose();
  };

  return (
    <Sheet open={!!item} onClose={close}>
      {item && (
        <div className="-mx-1 max-h-[80dvh] space-y-4 overflow-y-auto px-1 pb-1">
          <div className="flex gap-3">
            <Poster url={item.posterUrl} kind={item.kind} title={item.title} className="!w-20 shrink-0" />
            <div className="min-w-0 pt-1">
              <h2 className="text-lg font-semibold leading-tight tracking-tight">{item.title}</h2>
              <p className="mt-0.5 text-sm text-muted">
                {[item.kind === "movie" ? "Filme" : "Série", item.year].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          <div className="flex gap-1 rounded-full bg-canvas-soft/60 p-1">
            {(["want", "watching", "done"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onUpdate(item.id, { status: s })}
                className={cn("flex-1 rounded-full px-2 py-2 text-sm font-medium", item.status === s ? "bg-elevated text-white" : "text-muted")}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>

          {item.kind === "series" && item.status !== "want" && (
            <div className="grid grid-cols-2 gap-2">
              {(["season", "episode"] as const).map((f) => {
                const v = item[f] ?? (f === "season" ? 1 : 0);
                return (
                  <div key={f} className="rounded-2xl bg-canvas-soft/40 p-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted">{f === "season" ? "Temporada" : "Episódio"}</p>
                    <div className="mt-1 flex items-center justify-between">
                      <button
                        type="button"
                        aria-label="Menos"
                        onClick={() => onUpdate(item.id, { [f]: Math.max(0, v - 1) })}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-card-bg"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="text-xl font-semibold tabular-nums">{v}</span>
                      <button
                        type="button"
                        aria-label="Mais"
                        onClick={() =>
                          // Next season starts at episode 1.
                          onUpdate(item.id, f === "season" ? { season: v + 1, episode: 1 } : { episode: v + 1 })
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-card-bg"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted">A minha nota</p>
            <div className="mt-1 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} estrelas`}
                  onClick={() => onUpdate(item.id, { rating: item.rating === n ? undefined : n })}
                  className="p-1"
                >
                  <Star className={cn("h-7 w-7", (item.rating ?? 0) >= n ? "fill-amber-400 text-amber-400" : "text-muted/50")} />
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="px-1 text-xs font-medium uppercase tracking-wide text-muted">Notas</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Quem recomendou, onde ver (Netflix, HBO…), o que achaste"
              className="mt-1 w-full resize-none rounded-2xl bg-canvas-soft/40 px-4 py-3 text-sm text-ink outline-none ring-2 ring-transparent focus:bg-card-bg focus:ring-accent"
            />
          </label>

          <button
            type="button"
            onClick={close}
            className="w-full rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white transition active:scale-[0.98]"
          >
            Fechar
          </button>
          <DeleteRow
            label="Remover da lista"
            confirming={confirm}
            setConfirming={setConfirm}
            onConfirm={() => {
              onRemove(item.id);
              onClose();
            }}
          />
        </div>
      )}
    </Sheet>
  );
}

