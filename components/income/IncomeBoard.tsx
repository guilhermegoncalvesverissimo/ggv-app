"use client";

import { useMemo, useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { useIncome } from "@/lib/income/useIncome";
import { CYCLE_LABEL, monthlyCents, receivedThisMonth, type IncomeSource } from "@/lib/income/types";
import { useWallet } from "@/lib/wallet/useWallet";
import { formatCents } from "@/lib/wallet/format";
import { cn } from "@/lib/utils";
import { IncomeSheet } from "./IncomeSheet";

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-PT", { day: "numeric", month: "short" });
};

export function IncomeBoard() {
  const { sources, hydrated, error, add, update, remove } = useIncome();
  const { accounts, transactions } = useWallet();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<IncomeSource | null>(null);
  const [today] = useState(() => new Date());

  const totalMonth = sources.reduce((s, x) => s + monthlyCents(x), 0);
  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const rows = useMemo(
    () =>
      sources
        .map((s) => {
          const got = receivedThisMonth(s, transactions, today);
          return { s, monthly: monthlyCents(s), got, gotCents: got.reduce((a, t) => a + t.amountCents, 0) };
        })
        .sort((a, b) => b.monthly - a.monthly || a.s.name.localeCompare(b.s.name)),
    [sources, transactions, today]
  );
  const receivedCents = rows.reduce((a, r) => a + r.gotCents, 0);
  const tracked = sources.some((s) => s.cycle === "monthly");

  function status(r: (typeof rows)[number]): { text: string; tone: "ok" | "late" | "muted" } | null {
    const { s, got, gotCents } = r;
    if (got.length) {
      const last = got.map((t) => t.date).sort().at(-1)!;
      return { text: `Recebido a ${shortDate(last)} · ${formatCents(gotCents)}`, tone: "ok" };
    }
    if (s.cycle !== "monthly" || !s.payDay) return null;
    const d = today.getDate();
    if (d > s.payDay) return { text: `Ainda não chegou (dia ${s.payDay})`, tone: "late" };
    if (d === s.payDay) return { text: "Chega hoje", tone: "muted" };
    return { text: `Chega dia ${s.payDay}`, tone: "muted" };
  }

  if (!hydrated) {
    return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;
  }

  return (
    <>
      <section className="card p-6">
        <p className="text-xs uppercase tracking-wide text-muted">Por mês</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{formatCents(totalMonth)}</p>
        <p className="mt-1 text-sm text-muted">
          {sources.length === 0
            ? "Ainda sem fontes de rendimento."
            : `${sources.length} ${sources.length === 1 ? "fonte" : "fontes"} · ${formatCents(totalMonth * 12)} por ano`}
        </p>
        {tracked && sources.length > 0 && (
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-xs text-muted">
              <span>Recebido este mês</span>
              <span className="tabular-nums">
                {formatCents(receivedCents)} de {formatCents(totalMonth)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas-soft/60">
              <div
                className="h-full rounded-full bg-[#7bc043] transition-all"
                style={{ width: `${totalMonth ? Math.min(100, (receivedCents / totalMonth) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {error && <div className="card p-4 text-sm text-danger">{error}</div>}

      {sources.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <Wallet className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            Junta aqui tudo o que recebes: salário, freelance, rendas, subsídios… e quanto rende cada um.
          </p>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="rounded-full bg-elevated px-5 py-2.5 text-sm font-medium text-white transition active:scale-95"
          >
            Adicionar rendimento
          </button>
        </div>
      ) : (
        <section className="card divide-y divide-card-border px-4">
          {rows.map((r) => {
            const { s } = r;
            const st = status(r);
            const share = totalMonth ? Math.round((r.monthly / totalMonth) * 100) : 0;
            const sub = [st?.text, s.accountId ? accountName.get(s.accountId) : null].filter(Boolean).join(" · ");
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setEditing(s)}
                className={cn("flex w-full items-center gap-3 py-3 text-left", s.id.startsWith("temp_") && "opacity-60")}
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg text-white"
                  style={{ background: `linear-gradient(160deg, ${s.color}, ${s.color}cc)` }}
                >
                  {s.emoji ?? s.name[0]?.toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{s.name}</span>
                  <span
                    className={cn(
                      "block truncate text-xs",
                      st?.tone === "ok" ? "text-[#4f9a1f]" : st?.tone === "late" ? "text-danger" : "text-muted"
                    )}
                  >
                    {sub || `${share}% do total`}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold tabular-nums text-ink">{formatCents(s.amountCents)}</span>
                  <span className="block text-[11px] text-muted">
                    /{CYCLE_LABEL[s.cycle]}
                    {sources.length > 1 ? ` · ${share}%` : ""}
                  </span>
                </span>
              </button>
            );
          })}
        </section>
      )}

      <button
        type="button"
        aria-label="Adicionar rendimento"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-[calc(var(--nav-bottom)+5.5rem)] right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-elevated text-white shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)] transition active:scale-95"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      <IncomeSheet open={addOpen} onClose={() => setAddOpen(false)} accounts={accounts} onSubmit={add} />
      <IncomeSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        sub={editing}
        accounts={accounts}
        onSubmit={(v) => editing && update(editing.id, v)}
        onDelete={() => editing && remove(editing.id)}
      />
    </>
  );
}
