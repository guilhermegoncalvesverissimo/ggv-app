"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { categoriesFor, categoryById } from "@/lib/wallet/categories";
import { formatCents, formatDateRelative } from "@/lib/wallet/format";
import type { Transaction } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

/**
 * Confirms joining the picked transactions into one: which one stays as the
 * main (its account and bank id), the category, the note and the date.
 */
export function MergeSheet({
  open,
  onClose,
  picked,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  picked: Transaction[];
  onConfirm: (mainId: string, otherIds: string[], patch: { category: string; note?: string; date: string }) => void;
}) {
  const [mainId, setMainId] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");

  const key = open ? picked.map((t) => t.id).join(",") : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    if (open && picked.length) {
      // The biggest one leads: its category is most likely the right one.
      const main = [...picked].sort((a, b) => b.amountCents - a.amountCents)[0];
      setMainId(main.id);
      setCategory(main.category);
      setNote(main.note ?? "");
      setDate(main.date);
    }
  }

  const main = picked.find((t) => t.id === mainId) ?? picked[0];
  if (!main) return null;
  const total = picked.reduce((s, t) => s + (t.type === main.type ? t.amountCents : -t.amountCents), 0);
  const dates = [...new Set(picked.map((t) => t.date))].sort();

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 text-lg font-semibold tracking-tight">Juntar {picked.length} transações</h2>
      <p className="px-1 pt-1 text-sm text-muted">
        Ficam como uma só, de {formatCents(Math.max(0, total))}. Os movimentos do banco não se perdem: podes separar
        outra vez quando quiseres.
      </p>

      <ul className="mt-3 divide-y divide-card-border rounded-2xl bg-canvas-soft/40 px-3">
        {picked.map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="shrink-0">{categoryById(t.category)?.emoji ?? "❓"}</span>
            <span className="min-w-0 flex-1 truncate text-ink">{t.note || categoryById(t.category)?.label}</span>
            <span className="shrink-0 text-xs text-muted">{formatDateRelative(t.date)}</span>
            <span className="w-20 shrink-0 text-right tabular-nums text-ink">
              {t.type === "income" ? "+" : "-"}
              {formatCents(t.amountCents)}
            </span>
          </li>
        ))}
      </ul>

      <label className="mt-4 block">
        <span className="block text-xs font-medium uppercase tracking-wide text-muted">Nome</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ex.: Jantar de anos"
          className="mt-1 w-full rounded-2xl bg-canvas-soft/40 px-4 py-3 text-base text-ink outline-none ring-2 ring-transparent focus:bg-card-bg focus:ring-accent"
        />
      </label>

      {dates.length > 1 && (
        <div className="mt-3">
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">Data</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {dates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDate(d)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium",
                  date === d ? "bg-elevated text-white" : "bg-canvas-soft/40 text-ink"
                )}
              >
                {formatDateRelative(d)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3">
        <span className="block text-xs font-medium uppercase tracking-wide text-muted">Categoria</span>
        <div className="mt-1.5 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
          {categoriesFor(main.type).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium",
                category === c.id ? "bg-elevated text-white" : "bg-canvas-soft/40 text-ink"
              )}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm(
              main.id,
              picked.filter((t) => t.id !== main.id).map((t) => t.id),
              { category, note: note.trim() || undefined, date }
            );
            onClose();
          }}
          className="flex-1 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white"
        >
          Juntar
        </button>
      </div>
    </Sheet>
  );
}
