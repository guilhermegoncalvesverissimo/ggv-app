"use client";

import { useMemo, useState } from "react";
import { HandCoins } from "lucide-react";
import { useWallet } from "@/lib/wallet/useWallet";
import { categoryById } from "@/lib/wallet/categories";
import { formatCents } from "@/lib/wallet/format";
import type { Transaction } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";
import { AddTransactionSheet } from "./AddTransactionSheet";
import { openDebts } from "@/lib/wallet/debts";

/** Who sent the money, from the movement's note ("MB WAY · Migas" → "Migas"). */
function personOf(t: Transaction): string {
  const n = (t.note ?? "").replace(/^\s*mb ?way\s*[·:\-–]?\s*/i, "").trim();
  return n || "Sem nome";
}
const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const longDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" });
};

/**
 * History of every reimbursement ("acerto"): who paid you back, when, how
 * much, and which expenses it covered. Filter by person.
 */
export function SettlementsBoard() {
  const {
    transactions,
    accounts,
    customCategories,
    events,
    hydrated,
    addTransaction,
    updateTransaction,
    removeTransaction,
    addCategory,
    unmergeTransaction,
    unlinkCover,
    undoSplit,
    linkSplit,
    undoSplitPart,
    unmergeOne,
  } = useWallet();
  const [person, setPerson] = useState<string | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const byId = useMemo(() => new Map(transactions.map((t) => [t.id, t])), [transactions]);
  const all = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "income" && t.covers?.length)
        .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.createdAt - a.createdAt)),
    [transactions]
  );

  // Totals per person, biggest first.
  const people = useMemo(() => {
    const m = new Map<string, { name: string; cents: number; count: number }>();
    for (const t of all) {
      const name = personOf(t);
      const k = key(name);
      const covered = t.covers!.reduce((s, c) => s + c.amountCents, 0);
      const p = m.get(k) ?? { name, cents: 0, count: 0 };
      p.cents += covered;
      p.count += 1;
      m.set(k, p);
    }
    return [...m.entries()].map(([k, v]) => ({ key: k, ...v })).sort((a, b) => b.cents - a.cents);
  }, [all]);

  const shown = person ? all.filter((t) => key(personOf(t)) === person) : all;
  const owed = useMemo(() => openDebts(transactions), [transactions]);
  const owedTotal = owed.reduce((s, o) => s + o.cents, 0);
  const total = shown.reduce((s, t) => s + t.covers!.reduce((x, c) => x + c.amountCents, 0), 0);

  if (!hydrated) return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;

  return (
    <>
      <section className="card p-6">
        <p className="text-xs uppercase tracking-wide text-muted">
          {person ? `Devolvido por ${people.find((p) => p.key === person)?.name}` : "Devolvido no total"}
        </p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{formatCents(total)}</p>
        <p className="mt-1 text-sm text-muted">
          {shown.length === 0
            ? "Ainda sem acertos."
            : `${shown.length} ${shown.length === 1 ? "acerto" : "acertos"}${person ? "" : ` de ${people.length} ${people.length === 1 ? "pessoa" : "pessoas"}`}`}
        </p>
      </section>

      {owed.length > 0 && (
        <section className="card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold tracking-tight">Por receber</h2>
            <span className="text-sm font-semibold tabular-nums text-[#1e7fd0]">{formatCents(owedTotal)}</span>
          </div>
          <ul className="mt-2 divide-y divide-card-border">
            {owed.map((o) => (
              <li key={o.person} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-semibold text-ink">{o.person}</span>
                  <span className="shrink-0 text-sm tabular-nums text-ink">{formatCents(o.cents)}</span>
                </div>
                <p className="truncate text-xs text-muted">
                  {o.items.map((i) => `${i.tx.note || categoryById(i.tx.category)?.label} (${formatCents(i.cents)})`).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-muted">Das despesas marcadas com &quot;Paguei eu&quot;.</p>
        </section>
      )}

      {people.length > 1 && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <button
            type="button"
            onClick={() => setPerson(null)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium",
              person === null ? "bg-elevated text-white" : "bg-canvas-soft/50 text-ink"
            )}
          >
            Todos
          </button>
          {people.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPerson(p.key)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium",
                person === p.key ? "bg-elevated text-white" : "bg-canvas-soft/50 text-ink"
              )}
            >
              {p.name} · {formatCents(p.cents)}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <HandCoins className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            Quando alguém te devolver dinheiro, abre essa entrada nas Despesas e carrega em &quot;Reembolso de&quot;
            para dizer que despesas pagou. Fica tudo aqui.
          </p>
        </div>
      ) : (
        shown.map((t) => {
          const covered = t.covers!.reduce((s, c) => s + c.amountCents, 0);
          const rest = t.amountCents - covered;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setEditing(t)}
              className="card block w-full p-4 text-left transition active:scale-[0.99]"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-semibold text-ink">{personOf(t)}</span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-success">+{formatCents(t.amountCents)}</span>
              </div>
              <p className="text-xs text-muted">{longDate(t.date)}</p>
              <ul className="mt-2 space-y-1.5 border-t border-card-border pt-2">
                {t.covers!.map((c) => {
                  const e = byId.get(c.txId);
                  const cat = e ? categoryById(e.category) : undefined;
                  return (
                    <li key={c.txId} className="flex items-center gap-2 text-sm">
                      <span className="shrink-0">{cat?.emoji ?? "❓"}</span>
                      <span className="min-w-0 flex-1 truncate text-ink">
                        {e ? e.note || cat?.label : "Despesa apagada"}
                        {e && <span className="text-muted"> · {longDate(e.date)}</span>}
                      </span>
                      <span className="shrink-0 tabular-nums text-ink">
                        {formatCents(c.amountCents)}
                        {e && <span className="text-xs text-muted"> de {formatCents(e.amountCents)}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {rest > 0 && (
                <p className="mt-2 text-xs text-muted">{formatCents(rest)} contou como entrada normal.</p>
              )}
            </button>
          );
        })
      )}

      <AddTransactionSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        onAdd={addTransaction}
        onEdit={updateTransaction}
        onDelete={(id) => removeTransaction(id)}
        editing={editing}
        transactions={transactions}
        onUnmerge={unmergeTransaction}
        onUnlinkCover={unlinkCover}
        onUndoSplit={undoSplit}
        onUndoSplitPart={undoSplitPart}
        onUnmergeOne={unmergeOne}
        onUnlinkSplit={(root) => linkSplit(root, null)}
        onAddCategory={addCategory}
        customCategories={customCategories}
        accounts={accounts}
        defaultAccountId={accounts[0]?.id ?? ""}
        events={events}
      />
    </>
  );
}
