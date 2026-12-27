"use client";

import { useState } from "react";
import { Check, ChevronDown, HandCoins } from "lucide-react";
import { debtStatus } from "@/lib/wallet/debts";
import { formatCents } from "@/lib/wallet/format";
import type { Transaction } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

/**
 * Under a "Paguei eu" expense: who owes you and who already paid. Each person
 * turns "Paga" when a reimbursement is linked to them ("Reembolso de").
 */
export function DebtorsList({
  expense,
  all,
  onEdit,
}: {
  expense: Transaction;
  /** Every transaction (reimbursements may be in other months). */
  all: Transaction[];
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const status = debtStatus(expense, all);
  if (!status.length) return null;
  const done = status.filter((d) => d.paid).length;
  const owed = status.reduce((s, d) => s + Math.max(0, d.amountCents - d.paidCents), 0);

  return (
    <div className="px-5 pb-3 pl-[4.25rem]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-left text-xs font-semibold",
          done === status.length ? "bg-[#4f9a1f]/12 text-[#4f9a1f]" : "bg-[#1e7fd0]/10 text-[#1e7fd0]"
        )}
      >
        <HandCoins className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          {done === status.length
            ? "Paguei eu · já te pagaram todos"
            : `Paguei eu · ${done} de ${status.length} pagos · faltam ${formatCents(owed)}`}
        </span>
        <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 rounded-2xl bg-canvas-soft/40 p-2">
          <ul className="space-y-1">
            {status.map((d, i) => (
              <li key={i} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm">
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    d.paid ? "border-[#4f9a1f] bg-[#4f9a1f] text-white" : "border-card-border"
                  )}
                >
                  {d.paid && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className={cn("min-w-0 flex-1 truncate", d.paid ? "text-muted line-through" : "text-ink")}>{d.name}</span>
                <span className="shrink-0 text-right text-xs tabular-nums">
                  {d.paid ? (
                    <span className="font-semibold text-[#4f9a1f]">Paga</span>
                  ) : d.paidCents > 0 ? (
                    <span className="text-ink">
                      {formatCents(d.paidCents)} de {formatCents(d.amountCents)}
                    </span>
                  ) : (
                    <span className="text-ink">{formatCents(d.amountCents)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="px-2 pt-1.5 text-[11px] text-muted">
            Quando alguém te pagar, abre essa entrada e usa &quot;Reembolso de&quot; para a associar a esta despesa.
          </p>
          <button type="button" onClick={onEdit} className="mt-1 px-2 text-xs font-medium text-ink underline">
            Mudar pessoas ou valores
          </button>
        </div>
      )}
    </div>
  );
}
