"use client";

import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { categoryById } from "@/lib/wallet/categories";
import { formatCents, formatDateRelative } from "@/lib/wallet/format";
import { cn } from "@/lib/utils";
import { MergeSheet } from "./MergeSheet";
import { DebtorsList } from "./DebtorsList";
import { periodLabel, type Period } from "@/lib/wallet/period";
import type { Account, Transaction } from "@/lib/wallet/types";
import { SwipeableTxRow } from "./SwipeableTxRow";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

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
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  // Searching looks through every month, not just the one on show.
  const q = norm(query);
  const source = useMemo(() => {
    if (!q) return transactions;
    const words = q.split(/\s+/).filter(Boolean);
    return (allTransactions ?? transactions).filter((t) => {
      const cat = categoryById(t.category)?.label ?? "";
      const hay = norm(
        `${t.note ?? ""} ${cat} ${t.asset ?? ""} ${(t.amountCents / 100).toFixed(2).replace(".", ",")} ${t.date.split("-").reverse().join("/")} ${(t.debtors ?? []).map((d) => d.name).join(" ")}`
      );
      return words.every((w) => hay.includes(w));
    });
  }, [q, transactions, allTransactions]);
  const picked = picking ? source.filter((t) => picking.has(t.id)) : [];
  // Long-pressing a row starts picking, with that row already picked.
  const startPicking = (id: string) => {
    if (!onMerge) return;
    setOpenSwipeId(null);
    setPicking(new Set([id]));
    navigator.vibrate?.(12);
  };
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  // Transactions that were divided (some part points at them).
  const splitRoots = useMemo(
    () => new Set((allTransactions ?? transactions).map((t) => t.splitOf).filter(Boolean)),
    [transactions, allTransactions]
  );
  const ordered = useMemo(
    () =>
      [...source].sort(
        (a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0) || b.createdAt - a.createdAt
      ),
    [source]
  );

  return (
    <section id="transacoes" className="card scroll-mt-4 overflow-hidden">
      <div className="flex min-h-[3.25rem] items-center justify-between gap-3 px-5 pb-2 pt-5">
        {searching && !picking ? (
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Procurar nota, categoria, valor…"
              className="w-full rounded-full bg-canvas-soft/60 py-2 pl-9 pr-9 text-sm text-ink outline-none ring-2 ring-transparent focus:ring-accent [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="button"
              aria-label="Fechar pesquisa"
              onClick={() => {
                setSearching(false);
                setQuery("");
              }}
              className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <h2 className="text-sm font-semibold tracking-tight">Transações</h2>
            <span className="ml-auto text-xs text-muted">
              {picking
                ? `${picking.size} ${picking.size === 1 ? "escolhida" : "escolhidas"}`
                : `${transactions.length} · ${periodLabel(period)}`}
            </span>
            {picking ? (
              <button
                type="button"
                onClick={() => setPicking(null)}
                className="rounded-full bg-canvas-soft/60 px-3 py-1 text-xs font-semibold text-ink"
              >
                Cancelar
              </button>
            ) : (
              <button
                type="button"
                aria-label="Procurar transações"
                onClick={() => setSearching(true)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-canvas-soft/60 text-ink"
              >
                <Search className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      </div>
      {q && !picking && (() => {
        const out = source.filter((t) => t.type === "expense").reduce((s, t) => s + t.amountCents, 0);
        const inn = source.filter((t) => t.type === "income").reduce((s, t) => s + t.amountCents, 0);
        return (
          <div className="mx-5 mb-2 rounded-2xl bg-canvas-soft/50 px-3 py-2 text-xs">
            <p className="text-muted">
              {source.length} {source.length === 1 ? "resultado" : "resultados"} em todos os meses
            </p>
            {source.length > 0 && (
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm font-semibold tabular-nums">
                {out > 0 && <span className="text-ink">Saíram {formatCents(out)}</span>}
                {inn > 0 && <span className="text-success">Entraram {formatCents(inn)}</span>}
              </p>
            )}
          </div>
        );
      })()}
      {picking && (
        <p className="px-5 pb-2 text-xs text-muted">
          Toca noutras transações para as juntar numa só, ou para as ligar como partes de uma divisão.
        </p>
      )}
      {ordered.length === 0 ? (
        <p className="px-5 pb-5 pt-1 text-sm text-muted">
          {q ? "Nada encontrado." : "Sem transações neste período."}
        </p>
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
              onLongPress={onMerge ? () => startPicking(tx.id) : undefined}
              shareCents={shares ? (shares.get(tx.id) ?? 0) : undefined}
              split={tx.splitOf ? "part" : splitRoots.has(tx.id) ? "root" : undefined}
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
