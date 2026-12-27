"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWallet } from "@/lib/wallet/useWallet";
import { formatCents } from "@/lib/wallet/format";
import {
  type Period,
  currentMonth,
  isInPeriod,
  periodLabel,
} from "@/lib/wallet/period";
import { PeriodSelector } from "./PeriodSelector";
import { CategoriesOverview } from "./CategoriesOverview";
import { AddTransactionSheet } from "./AddTransactionSheet";
import { TransactionList } from "./TransactionList";
import { SharedExpenseSheet } from "./SharedExpenseSheet";
import { withShares } from "@/lib/wallet/share";
import { findOldSplits } from "@/lib/wallet/split";
import { withoutInvestments } from "@/lib/wallet/invest";
import { EventsSection } from "./EventsSection";
import type { Transaction } from "@/lib/wallet/types";

/**
 * Everything expense-related, split out of the wallet so the "Despesas" tile
 * has somewhere to land. The wallet keeps the balance, budgets and the full
 * transaction list; the category breakdown lives here.
 */
export function ExpensesBoard() {
  const {
    transactions,
    customCategories,
    accounts,
    hydrated,
    addTransaction,
    updateTransaction,
    removeTransaction,
    mergeTransactions,
    unmergeTransaction,
    linkSplit,
    unlinkCover,
    undoSplit,
    undoSplitPart,
    unmergeOne,
    addCategory,
    events,
    addEvent,
  } = useWallet();
  const [period, setPeriod] = useState<Period>(() => currentMonth());
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [sharing, setSharing] = useState<Transaction | null>(null);
  // Names to offer in "Paguei eu": people who owed you or paid you back before.
  const knownNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const t of transactions) {
      for (const d of t.debtors ?? []) seen.set(d.name.toLowerCase(), d.name);
      for (const c of t.covers ?? []) if (c.person) seen.set(c.person.toLowerCase(), c.person);
    }
    return [...seen.values()];
  }, [transactions]);

  const filtered = useMemo(
    () => transactions.filter((t) => isInPeriod(t.date, period)),
    [transactions, period]
  );
  // Your share only (reimbursed parts left out), for totals and categories.
  const shares = useMemo(
    () => withoutInvestments(withShares(transactions)).filter((t) => isInPeriod(t.date, period)),
    [transactions, period]
  );
  // Your share of every movement in the list (investments included: they're
  // only left out of the totals, not shown as worth nothing).
  const shareById = useMemo(
    () => new Map(withShares(transactions).map((t) => [t.id, t.amountCents])),
    [transactions]
  );
  const byId = useMemo(() => new Map(transactions.map((t) => [t.id, t])), [transactions]);
  // Editing always starts from the real movement, never the share.
  const editReal = (t: Transaction) => setEditingTx(byId.get(t.id) ?? t);

  // Net result of the period: what came in minus what went out.
  const { income, expense } = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of shares) {
      if (t.type === "income") income += t.amountCents;
      else expense += t.amountCents;
    }
    return { income, expense };
  }, [shares]);
  const net = income - expense;

  // Splits made before the link was kept get linked as soon as they're seen,
  // so they show as split everywhere (once per session each).
  const linkedOld = useRef(new Set<string>());
  useEffect(() => {
    if (!hydrated) return;
    for (const g of findOldSplits(transactions)) {
      if (linkedOld.current.has(g.root)) continue;
      linkedOld.current.add(g.root);
      linkSplit(g.root, g.parts);
    }
  }, [hydrated, transactions, linkSplit]);

  // Coming from the "Transações" tile (#transacoes): scroll to the list once it exists.
  useEffect(() => {
    if (hydrated && window.location.hash === "#transacoes")
      document.getElementById("transacoes")?.scrollIntoView({ block: "start" });
  }, [hydrated]);

  if (!hydrated) {
    return (
      <div className="card flex items-center justify-center p-10 text-sm text-muted">
        A carregar…
      </div>
    );
  }

  return (
    <>
      <PeriodSelector value={period} onChange={setPeriod} />

      <section className="card p-6">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted">
          <Scale className="h-4 w-4" />
          Total · {periodLabel(period)}
        </div>
        <div
          className={cn(
            "mt-2 text-4xl font-semibold tracking-tight tabular-nums",
            net > 0 ? "text-[#4f9a1f]" : net < 0 ? "text-danger" : "text-ink"
          )}
        >
          {net > 0 ? "+" : net < 0 ? "-" : ""}
          {formatCents(Math.abs(net))}
        </div>
        <div className="mt-3 flex gap-4 text-sm">
          <span className="flex items-center gap-1.5 text-muted">
            <TrendingUp className="h-4 w-4 text-[#4f9a1f]" />
            <span className="tabular-nums text-ink">{formatCents(income)}</span> entradas
          </span>
          <span className="flex items-center gap-1.5 text-muted">
            <TrendingDown className="h-4 w-4 text-danger" />
            <span className="tabular-nums text-ink">{formatCents(expense)}</span> saídas
          </span>
        </div>
      </section>

      <CategoriesOverview
        transactions={shares}
        onEditTransaction={editReal}
      />

      <EventsSection events={events} transactions={transactions} period={period} onAdd={addEvent} />

      <TransactionList
        transactions={filtered}
        accounts={accounts}
        period={period}
        onEdit={setEditingTx}
        onDelete={removeTransaction}
        shares={shareById}
        onMerge={mergeTransactions}
        onLinkSplit={linkSplit}
        onShared={setSharing}
        allTransactions={transactions}
      />

      <button
        type="button"
        aria-label="Adicionar despesa"
        onClick={() => setAddTxOpen(true)}
        className="fixed bottom-[calc(var(--nav-bottom)+5.5rem)] right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-elevated text-white shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)] transition active:scale-95"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      <SharedExpenseSheet
        open={!!sharing}
        onClose={() => setSharing(null)}
        expense={sharing}
        knownNames={knownNames}
        onSave={(debtors) => sharing && updateTransaction(sharing.id, { debtors })}
      />

      {/* Opens on "Despesa" by default (the sheet resets to expense). */}
      <AddTransactionSheet
        open={addTxOpen}
        onClose={() => setAddTxOpen(false)}
        onAdd={addTransaction}
        onAddCategory={addCategory}
        customCategories={customCategories}
        accounts={accounts}
        defaultAccountId={accounts[0]?.id ?? ""}
        events={events}
      />
      <AddTransactionSheet
        open={!!editingTx}
        onClose={() => setEditingTx(null)}
        onAdd={addTransaction}
        onEdit={updateTransaction}
        onDelete={(id) => removeTransaction(id)}
        editing={editingTx}
        transactions={transactions}
        onUnmerge={unmergeTransaction}
        onUnlinkSplit={(root) => linkSplit(root, null)}
        onUnlinkCover={unlinkCover}
        onUndoSplit={undoSplit}
        onUndoSplitPart={undoSplitPart}
        onUnmergeOne={unmergeOne}
        onAddCategory={addCategory}
        customCategories={customCategories}
        accounts={accounts}
        defaultAccountId={accounts[0]?.id ?? ""}
        events={events}
      />
    </>
  );
}
