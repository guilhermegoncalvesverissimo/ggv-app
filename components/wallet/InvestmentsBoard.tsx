"use client";

import { useMemo, useState } from "react";
import { ChevronDown, LineChart, Pencil } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { useWallet } from "@/lib/wallet/useWallet";
import { useAssets } from "@/lib/wallet/useAssets";
import { positions, totals, type Position } from "@/lib/wallet/portfolio";
import { assetOf } from "@/lib/wallet/invest";
import { formatCents, parseAmountToCents } from "@/lib/wallet/format";
import type { Transaction } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" });
};
const pct = (gain: number, base: number) =>
  base > 0 ? `${gain > 0 ? "+" : ""}${((gain / base) * 100).toFixed(1).replace(".", ",")}%` : "";
const tone = (n: number) => (n > 0 ? "text-[#4f9a1f]" : n < 0 ? "text-danger" : "text-ink");

/**
 * Every investment movement (category "Investimento"), grouped by asset, so
 * each position can be valued: give it its current value and see the gain.
 */
export function InvestmentsBoard() {
  const { transactions, hydrated, updateTransaction } = useWallet();
  const { assets, missing, error, setValue } = useAssets();
  const ps = useMemo(() => positions(transactions, assets), [transactions, assets]);
  const t = totals(ps);
  const [open, setOpen] = useState<string | null>(null);
  const [valuing, setValuing] = useState<Position | null>(null);
  const [moving, setMoving] = useState<Transaction | null>(null);

  if (!hydrated) return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;

  return (
    <>
      <section className="card p-6">
        <p className="text-xs uppercase tracking-wide text-muted">Investido</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{formatCents(t.invested)}</p>
        {t.valuedCount > 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-canvas-soft/40 p-3">
              <p className="text-xs text-muted">Vale hoje</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums">{formatCents(t.value)}</p>
            </div>
            <div className="rounded-2xl bg-canvas-soft/40 p-3">
              <p className="text-xs text-muted">Ganho / perda</p>
              <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", tone(t.gain))}>
                {formatCents(t.gain, { signed: t.gain !== 0 })}{" "}
                <span className="text-sm">{pct(t.gain, t.invested)}</span>
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-sm text-muted">
            {ps.length === 0 ? "Ainda sem investimentos." : "Põe o valor atual de cada posição para veres o ganho."}
          </p>
        )}
        {t.valuedCount > 0 && t.valuedCount < ps.length && (
          <p className="mt-2 text-xs text-muted">As posições ainda sem valor contam pelo que investiste.</p>
        )}
      </section>

      {missing && <div className="card p-4 text-sm text-danger">Falta correr o SQL supabase/0025_investments.sql.</div>}
      {error && <div className="card p-4 text-sm text-danger">{error}</div>}

      {ps.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <LineChart className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            Põe as compras de investimento na categoria &quot;Investimento&quot;: deixam de contar como despesa e
            aparecem aqui, agrupadas por ativo.
          </p>
        </div>
      ) : (
        ps.map((p) => {
          const gain = p.valueCents != null ? p.valueCents - p.investedCents : null;
          const isOpen = open === p.name;
          return (
            <section key={p.name} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : p.name)}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-ink">{p.name}</span>
                  <span className="block text-xs text-muted">
                    {p.buys.length} {p.buys.length === 1 ? "compra" : "compras"}
                    {p.withdrawals.length ? ` · ${p.withdrawals.length} levantamento${p.withdrawals.length > 1 ? "s" : ""}` : ""}
                    {p.valuedAt ? ` · valor de ${shortDate(p.valuedAt.slice(0, 10))}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-base font-semibold tabular-nums text-ink">
                    {formatCents(p.valueCents ?? p.investedCents)}
                  </span>
                  <span className={cn("block text-xs tabular-nums", gain == null ? "text-muted" : tone(gain))}>
                    {gain == null
                      ? `investido ${formatCents(p.investedCents)}`
                      : `${formatCents(gain, { signed: gain !== 0 })} ${pct(gain, p.investedCents)}`}
                  </span>
                </span>
                <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-muted transition", isOpen && "rotate-180")} />
              </button>

              {isOpen && (
                <div className="border-t border-card-border px-4 pb-4 pt-3">
                  <div className="mb-3 flex items-center justify-between rounded-2xl bg-canvas-soft/40 px-3 py-2.5 text-sm">
                    <span className="text-muted">Investido</span>
                    <span className="tabular-nums text-ink">{formatCents(p.investedCents)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setValuing(p)}
                    className="mb-3 w-full rounded-full bg-elevated px-4 py-2.5 text-sm font-medium text-white"
                  >
                    {p.valueCents == null ? "Pôr o valor atual" : "Atualizar o valor"}
                  </button>
                  <ul className="divide-y divide-card-border">
                    {[...p.buys, ...p.withdrawals]
                      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
                      .map((tx) => (
                        <li key={tx.id}>
                          <button
                            type="button"
                            onClick={() => setMoving(tx)}
                            className="flex w-full items-center gap-3 py-2.5 text-left text-sm"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-ink">
                                {tx.type === "income" ? "Levantamento" : "Compra"}
                                {tx.note && tx.note !== p.name ? ` · ${tx.note}` : ""}
                              </span>
                              <span className="block text-xs text-muted">{shortDate(tx.date)}</span>
                            </span>
                            <span className={cn("shrink-0 tabular-nums", tx.type === "income" ? "text-success" : "text-ink")}>
                              {tx.type === "income" ? "-" : "+"}
                              {formatCents(tx.amountCents)}
                            </span>
                            <Pencil className="h-3.5 w-3.5 shrink-0 text-muted" />
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })
      )}

      <ValueSheet
        position={valuing}
        onClose={() => setValuing(null)}
        onSave={(cents) => valuing && setValue(valuing.name, cents)}
      />
      <AssetSheet
        tx={moving}
        names={ps.map((p) => p.name)}
        onClose={() => setMoving(null)}
        onSave={(name) => moving && updateTransaction(moving.id, { asset: name })}
      />
    </>
  );
}

function ValueSheet({
  position,
  onClose,
  onSave,
}: {
  position: Position | null;
  onClose: () => void;
  onSave: (cents: number | null) => void;
}) {
  const [v, setV] = useState("");
  const [last, setLast] = useState<string | null>(null);
  const key = position?.name ?? null;
  if (key !== last) {
    setLast(key);
    setV(position?.valueCents != null ? (position.valueCents / 100).toFixed(2).replace(".", ",") : "");
  }
  const cents = parseAmountToCents(v);
  return (
    <Sheet open={!!position} onClose={onClose}>
      <h2 className="px-1 text-lg font-semibold tracking-tight">Quanto vale hoje?</h2>
      <p className="px-1 pt-1 text-sm text-muted">
        {position?.name}: investiste {formatCents(position?.investedCents ?? 0)}. Vê o valor na plataforma e escreve-o
        aqui.
      </p>
      <form
        className="space-y-3 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!Number.isFinite(cents)) return;
          onSave(cents);
          onClose();
        }}
      >
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={v}
          onChange={(e) => setV(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 12))}
          placeholder="0,00 €"
          className="w-full rounded-2xl bg-canvas-soft/40 px-4 py-3 text-2xl font-semibold tabular-nums text-ink outline-none ring-2 ring-transparent focus:ring-accent"
        />
        <div className="flex gap-2">
          {position?.valueCents != null && (
            <button
              type="button"
              onClick={() => {
                onSave(null);
                onClose();
              }}
              className="rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-danger"
            >
              Limpar
            </button>
          )}
          <button type="button" onClick={onClose} className="flex-1 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!Number.isFinite(cents)}
            className="flex-1 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
          >
            Guardar
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Moves a buy to another asset (or a new one). */
function AssetSheet({
  tx,
  names,
  onClose,
  onSave,
}: {
  tx: Transaction | null;
  names: string[];
  onClose: () => void;
  onSave: (name: string | null) => void;
}) {
  const [v, setV] = useState("");
  const [last, setLast] = useState<string | null>(null);
  const key = tx?.id ?? null;
  if (key !== last) {
    setLast(key);
    setV(tx ? assetOf(tx) : "");
  }
  if (!tx) return null;
  return (
    <Sheet open={!!tx} onClose={onClose}>
      <h2 className="px-1 text-lg font-semibold tracking-tight">De que ativo é?</h2>
      <p className="px-1 pt-1 text-sm text-muted">
        {tx.type === "income" ? "Levantamento" : "Compra"} de {formatCents(tx.amountCents)} a {shortDate(tx.date)}
        {tx.note ? ` (${tx.note})` : ""}. Junta as compras do mesmo ativo para o avaliares de uma vez.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {names.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setV(n)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium",
              v === n ? "bg-elevated text-white" : "bg-canvas-soft/40 text-ink"
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <input
        type="text"
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Ex.: Bitcoin, S&P 500, Trade Republic"
        className="mt-3 w-full rounded-2xl bg-canvas-soft/40 px-4 py-3 text-base text-ink outline-none ring-2 ring-transparent focus:ring-accent"
      />
      <div className="flex gap-2 pt-3">
        <button type="button" onClick={onClose} className="flex-1 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink">
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => {
            const name = v.trim();
            // Back to the note's name: no tag needed.
            onSave(!name || name === (tx.note ?? "").trim() ? null : name);
            onClose();
          }}
          className="flex-1 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white"
        >
          Guardar
        </button>
      </div>
    </Sheet>
  );
}
