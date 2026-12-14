"use client";

import { useMemo, useState } from "react";
import { periodLabel, type Period } from "@/lib/wallet/period";
import type { Account, Transaction } from "@/lib/wallet/types";
import { SwipeableTxRow } from "./SwipeableTxRow";

/** Rows shown at first; "Mostrar mais" reveals the rest in steps. */
const PAGE = 50;

/** The period's movements, newest first: tap to edit, swipe to delete. */
export function TransactionList({
  transactions,
  accounts,
  period,
  onEdit,
  onDelete,
  shares,
}: {
  transactions: Transaction[];
  /** Your share of each movement, by id (reimbursed parts left out). */
  shares?: Map<string, number>;
  accounts: Account[];
  period: Period;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}) {
  const [visible, setVisible] = useState(PAGE);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const ordered = useMemo(
    () =>
      [...transactions].sort(
        (a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0) || b.createdAt - a.createdAt
      ),
    [transactions]
  );

  return (
    <section id="transacoes" className="card scroll-mt-4 overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <h2 className="text-sm font-semibold tracking-tight">Transações</h2>
        <span className="text-xs text-muted">
          {transactions.length} · {periodLabel(period)}
        </span>
      </div>
      {ordered.length === 0 ? (
        <p className="px-5 pb-5 pt-1 text-sm text-muted">Sem transações neste período.</p>
      ) : (
        <ul>
          {ordered.slice(0, visible).map((tx) => (
            <SwipeableTxRow
              key={tx.id}
              tx={tx}
              account={accountById.get(tx.accountId)}
              showAccountBadge={accounts.length > 1}
              isOpen={openSwipeId === tx.id}
              onRequestOpen={() => setOpenSwipeId(tx.id)}
              onClose={() => setOpenSwipeId((id) => (id === tx.id ? null : id))}
              onDelete={() => {
                onDelete(tx.id);
                if (openSwipeId === tx.id) setOpenSwipeId(null);
              }}
              onTap={() => onEdit(tx)}
              shareCents={shares ? (shares.get(tx.id) ?? 0) : undefined}
            />
          ))}
        </ul>
      )}
      {ordered.length > visible && (
        <button
          type="button"
          onClick={() => setVisible((v) => v + PAGE)}
          className="w-full border-t border-card-border px-5 py-3.5 text-sm font-medium text-ink"
        >
          Mostrar mais ({ordered.length - visible} restantes)
        </button>
      )}
    </section>
  );
}
