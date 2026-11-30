"use client";

import { useMemo, useState } from "react";
import { Plus, Repeat } from "lucide-react";
import { useSubscriptions } from "@/lib/subscriptions/useSubscriptions";
import { CYCLE_LABEL, daysUntil, monthlyCents, upcoming, type Subscription } from "@/lib/subscriptions/types";
import { useWallet } from "@/lib/wallet/useWallet";
import { formatCents } from "@/lib/wallet/format";
import { cn } from "@/lib/utils";
import { SubscriptionSheet } from "./SubscriptionSheet";

function whenLabel(iso: string): string {
  const d = daysUntil(iso);
  if (d === 0) return "Cobra hoje";
  if (d === 1) return "Cobra amanhã";
  if (d < 7) return `Cobra em ${d} dias`;
  const [y, m, day] = iso.split("-").map(Number);
  return `Cobra a ${new Date(y, m - 1, day).toLocaleDateString("pt-PT", { day: "numeric", month: "short" })}`;
}

export function SubscriptionsBoard() {
  const { subs, hydrated, error, add, update, remove } = useSubscriptions();
  const { accounts } = useWallet();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);

  const totalMonth = subs.reduce((s, x) => s + monthlyCents(x), 0);
  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  // Next to charge first; the ones without a date at the end.
  const ordered = useMemo(
    () =>
      subs
        .map((s) => ({ s, next: upcoming(s) }))
        .sort((a, b) => (a.next ?? "9999").localeCompare(b.next ?? "9999") || a.s.name.localeCompare(b.s.name)),
    [subs]
  );

  if (!hydrated) {
    return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;
  }

  return (
    <>
      <section className="card p-6">
        <p className="text-xs uppercase tracking-wide text-muted">Por mês</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{formatCents(totalMonth)}</p>
        <p className="mt-1 text-sm text-muted">
          {subs.length === 0
            ? "Ainda sem subscrições."
            : `${subs.length} ${subs.length === 1 ? "subscrição ativa" : "subscrições ativas"} · ${formatCents(totalMonth * 12)} por ano`}
        </p>
      </section>

      {error && <div className="card p-4 text-sm text-danger">{error}</div>}

      {subs.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <Repeat className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            Junta aqui tudo o que pagas todos os meses ou anos: streaming, ginásio, telemóvel, apps…
          </p>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="rounded-full bg-elevated px-5 py-2.5 text-sm font-medium text-white transition active:scale-95"
          >
            Adicionar subscrição
          </button>
        </div>
      ) : (
        <section className="card divide-y divide-card-border px-4">
          {ordered.map(({ s, next }) => (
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
                <span className="block truncate text-xs text-muted">
                  {[next ? whenLabel(next) : null, s.accountId ? accountName.get(s.accountId) : null]
                    .filter(Boolean)
                    .join(" · ") || "Sem data de cobrança"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-semibold tabular-nums text-ink">{formatCents(s.amountCents)}</span>
                <span className="block text-[11px] text-muted">/{CYCLE_LABEL[s.cycle]}</span>
              </span>
            </button>
          ))}
        </section>
      )}

      <button
        type="button"
        aria-label="Adicionar subscrição"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-[calc(var(--nav-bottom)+5.5rem)] right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-elevated text-white shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)] transition active:scale-95"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      <SubscriptionSheet open={addOpen} onClose={() => setAddOpen(false)} accounts={accounts} onSubmit={add} />
      <SubscriptionSheet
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
