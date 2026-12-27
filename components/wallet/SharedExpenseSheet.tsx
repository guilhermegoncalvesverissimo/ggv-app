"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { formatCents, parseAmountToCents } from "@/lib/wallet/format";
import { categoryById } from "@/lib/wallet/categories";
import type { Debtor, Transaction } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

type Row = { name: string; amount: string };
const toText = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/**
 * "Paguei eu": you paid for several people. Say how many were there (you
 * included) and who; each gets an equal part (rounded up to the cent), which
 * can be changed. The expense then shows who still owes you.
 */
export function SharedExpenseSheet({
  open,
  onClose,
  expense,
  knownNames,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  expense: Transaction | null;
  /** Names used before, offered as quick picks. */
  knownNames: string[];
  onSave: (debtors: Debtor[] | null) => void;
}) {
  const [people, setPeople] = useState(2);
  const [rows, setRows] = useState<Row[]>([]);
  const [focus, setFocus] = useState(0);

  const key = open && expense ? expense.id : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    if (expense) {
      const d = expense.debtors ?? [];
      const n = d.length ? d.length + 1 : 2;
      setPeople(n);
      setRows(
        d.length
          ? d.map((x) => ({ name: x.name, amount: toText(x.amountCents) }))
          : [{ name: "", amount: toText(Math.ceil(expense.amountCents / n)) }]
      );
      setFocus(0);
    }
  }
  if (!expense) return null;

  const part = (n: number) => Math.ceil(expense.amountCents / n);
  const setCount = (n: number) => {
    const p = Math.min(20, Math.max(2, n));
    setPeople(p);
    // Keep the names typed so far; every part goes back to an equal split.
    setRows((r) => Array.from({ length: p - 1 }, (_, i) => ({ name: r[i]?.name ?? "", amount: toText(part(p)) })));
  };
  const cents = rows.map((r) => parseAmountToCents(r.amount));
  const owed = cents.reduce((s, c) => s + (Number.isFinite(c) ? c : 0), 0);
  const mine = expense.amountCents - owed;
  const valid = rows.length > 0 && rows.every((r, i) => r.name.trim() && Number.isFinite(cents[i]) && cents[i] > 0) && mine >= 0;
  const used = new Set(rows.map((r) => r.name.trim().toLowerCase()));
  const picks = knownNames.filter((n) => !used.has(n.toLowerCase())).slice(0, 12);
  const cat = categoryById(expense.category);

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 text-lg font-semibold tracking-tight">Paguei eu</h2>
      <p className="px-1 pt-1 text-sm text-muted">
        {cat?.emoji} {expense.note || cat?.label} · {formatCents(expense.amountCents)}. Diz com quem dividiste: fica
        registado quem te deve e quanto.
      </p>

      <div className="mt-3 flex items-center justify-between rounded-2xl bg-canvas-soft/50 px-4 py-2.5">
        <span className="text-sm text-ink">Quantas pessoas eram, contigo</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Menos"
            onClick={() => setCount(people - 1)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card-bg text-ink shadow-sm"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-6 text-center text-base font-semibold tabular-nums">{people}</span>
          <button
            type="button"
            aria-label="Mais"
            onClick={() => setCount(people + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card-bg text-ink shadow-sm"
          >
            <Plus className="h-4 w-4" />
          </button>
        </span>
      </div>

      <ul className="mt-3 space-y-2">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-2">
            <input
              type="text"
              value={r.name}
              autoCapitalize="words"
              onFocus={() => setFocus(i)}
              onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))}
              placeholder={`Pessoa ${i + 1}`}
              className="min-w-0 flex-1 rounded-2xl bg-canvas-soft/40 px-4 py-3 text-base text-ink outline-none ring-2 ring-transparent focus:bg-card-bg focus:ring-accent"
            />
            <input
              type="text"
              inputMode="decimal"
              aria-label="Quanto deve"
              value={r.amount}
              onChange={(e) =>
                setRows((x) =>
                  x.map((y, j) => (j === i ? { ...y, amount: e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10) } : y))
                )
              }
              className="w-24 shrink-0 rounded-2xl bg-canvas-soft/40 px-3 py-3 text-right text-base tabular-nums text-ink outline-none ring-2 ring-transparent focus:bg-card-bg focus:ring-accent"
            />
          </li>
        ))}
      </ul>

      {picks.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {picks.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() =>
                setRows((x) => {
                  // Fills the focused name if it's empty, else the first empty one.
                  const target = !x[focus]?.name.trim() ? focus : x.findIndex((y) => !y.name.trim());
                  if (target < 0) return x;
                  return x.map((y, j) => (j === target ? { ...y, name: n } : y));
                })
              }
              className="rounded-full bg-canvas-soft/60 px-3 py-1 text-sm text-ink"
            >
              {n}
            </button>
          ))}
        </div>
      )}

      <div className={cn("mt-3 rounded-2xl px-4 py-3 text-sm", mine < 0 ? "bg-danger/10 text-danger" : "bg-canvas-soft/50 text-ink")}>
        {mine < 0
          ? `As partes somam ${formatCents(owed)}, mais do que pagaste.`
          : `Devem-te ${formatCents(owed)}. A tua parte: ${formatCents(mine)}.`}
      </div>

      <div className="flex gap-2 pt-3">
        {(expense.debtors?.length ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => {
              onSave(null);
              onClose();
            }}
            className="rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-danger"
          >
            Remover
          </button>
        )}
        <button type="button" onClick={onClose} className="flex-1 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink">
          Cancelar
        </button>
        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            onSave(rows.map((r, i) => ({ name: r.name.trim(), amountCents: cents[i] })));
            onClose();
          }}
          className="flex-1 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
        >
          Guardar
        </button>
      </div>
    </Sheet>
  );
}
