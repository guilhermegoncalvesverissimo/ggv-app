"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { categoryById } from "@/lib/wallet/categories";
import { formatCents, formatDateRelative } from "@/lib/wallet/format";
import { cn } from "@/lib/utils";
import { MergeSheet } from "./MergeSheet";
import { DebtorsList } from "./DebtorsList";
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
  onMerge,
  onLinkSplit,
  onShared,
  allTransactions,
}: {
  transactions: Transaction[];
  /** When given, the list offers "Juntar" (pick several, join into one). */
  onMerge?: (mainId: string, otherIds: string[], patch: { category: string; note?: string; date: string }) => void;
  /** Links the picked ones as the parts of one split (the biggest is the original). */
  onLinkSplit?: (rootId: string, partIds: string[]) => void;
  /** "Paguei eu" on an expense (swipe action, and editing who owes you). */
  onShared?: (tx: Transaction) => void;
  /** Every transaction, to know who already paid back (reimbursements can be in other months). */
  allTransactions?: Transaction[];
  /** Your share of each movement, by id (reimbursed parts left out). */
  shares?: Map<string, number>;
  accounts: Account[];
  period: Period;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}) {
  const [visible, setVisible] = useState(PAGE);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  // Picking mode for "Juntar": ids of the picked rows.
  const [picking, setPicking] = useState<Set<string> | null>(null);
  const [merging, setMerging] = useState(false);
  const picked = picking ? transactions.filter((t) => picking.has(t.id)) : [];
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  // Transactions that were divided (some part points at them).
  const splitRoots = useMemo(() => new Set(transactions.map((t) => t.splitOf).filter(Boolean)), [transactions]);
  const ordered = useMemo(
    () =>
      [...transactions].sort(
        (a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0) || b.createdAt - a.createdAt
      ),
    [transactions]
  );

  return (
    <section id="transacoes" className="card scroll-mt-4 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
        <h2 className="text-sm font-semibold tracking-tight">Transações</h2>
        <span className="ml-auto text-xs text-muted">
          {picking ? `${picking.size} escolhidas` : `${transactions.length} · ${periodLabel(period)}`}
        </span>
        {onMerge && transactions.length > 1 && (
          <button
            type="button"
            onClick={() => setPicking((p) => (p ? null : new Set()))}
            className="rounded-full bg-canvas-soft/60 px-3 py-1 text-xs font-semibold text-ink"
          >
            {picking ? "Cancelar" : "Selecionar"}
          </button>
        )}
      </div>
      {picking && (
        <p className="px-5 pb-2 text-xs text-muted">
          Escolhe as transações para as juntar numa só, ou para as ligar como partes de uma divisão.
        </p>
      )}
      {ordered.length === 0 ? (
        <p className="px-5 pb-5 pt-1 text-sm text-muted">Sem transações neste período.</p>
      ) : (
        <ul>
          {ordered.slice(0, visible).map((tx) =>
            picking ? (
              <li key={tx.id} className="border-t border-canvas-soft/40 first:border-t-0">
                <button
                  type="button"
                  onClick={() =>
                    setPicking((p) => {
                      const n = new Set(p);
                      if (n.has(tx.id)) n.delete(tx.id);
                      else n.add(tx.id);
                      return n;
                    })
                  }
                  className="flex w-full items-center gap-3 px-5 py-3 text-left"
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                      picking.has(tx.id) ? "border-elevated bg-elevated text-white" : "border-card-border"
                    )}
                  >
                    {picking.has(tx.id) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {categoryById(tx.category)?.emoji} {tx.note || categoryById(tx.category)?.label || "Outras"}
                    </span>
                    <span className="block text-xs text-muted">{formatDateRelative(tx.date)}</span>
                  </span>
                  <span className={cn("shrink-0 text-sm font-semibold tabular-nums", tx.type === "income" ? "text-success" : "text-ink")}>
                    {tx.type === "income" ? "+" : "-"}
                    {formatCents(tx.amountCents)}
                  </span>
                </button>
              </li>
            ) : (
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
              split={!!tx.splitOf || splitRoots.has(tx.id)}
              onShared={onShared && tx.type === "expense" ? () => onShared(tx) : undefined}
              footer={
                tx.debtors?.length && onShared ? (
                  <DebtorsList expense={tx} all={allTransactions ?? transactions} onEdit={() => onShared(tx)} />
                ) : undefined
              }
            />
            )
          )}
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
      {picking && picking.size >= 2 && (
        <div className="border-t border-card-border p-3">
          <button
            type="button"
            onClick={() => setMerging(true)}
            className="w-full rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white"
          >
            Juntar {picking.size} transações
          </button>
          {onLinkSplit && (
            <button
              type="button"
              onClick={() => {
                // The biggest part stands for the original movement.
                const root = [...picked].sort((a, b) => b.amountCents - a.amountCents)[0];
                onLinkSplit(
                  root.id,
                  picked.map((t) => t.id)
                );
                setPicking(null);
              }}
              className="mt-2 w-full rounded-full bg-canvas-soft/60 px-4 py-3 text-sm font-medium text-ink"
            >
              São partes de uma divisão
            </button>
          )}
        </div>
      )}
      {onMerge && (
        <MergeSheet
          open={merging}
          onClose={() => setMerging(false)}
          picked={picked}
          onConfirm={(mainId, others, patch) => {
            onMerge(mainId, others, patch);
            setPicking(null);
          }}
        />
      )}
    </section>
  );
}
