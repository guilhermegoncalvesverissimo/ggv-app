"use client";

import { useState } from "react";
import { Bitcoin, Pencil, Plus, RefreshCw } from "lucide-react";
import { useLoans, usePrices } from "@/lib/loans/useLoans";
import {
  analyse,
  fmtAsset,
  fmtEur,
  fmtPct,
  ltvTone,
  type CollateralEvent,
  type Loan,
  type Prices,
} from "@/lib/loans/types";
import { cn } from "@/lib/utils";
import { CollateralSheet, DebtSheet, LoanSheet } from "./LoanSheets";

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" });
};

const TONE = { ok: "text-[#4f9a1f]", warn: "text-[#d98a00]", danger: "text-danger" } as const;

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-ink", tone)}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

function LoanView({ loan, prices, onUpdate, onRemove }: {
  loan: Loan;
  prices: Prices;
  onUpdate: (patch: Partial<Loan>) => void;
  onRemove: () => void;
}) {
  const a = analyse(loan, prices);
  const tone = ltvTone(a.ltv, loan);
  const [editOpen, setEditOpen] = useState(false);
  const [debtOpen, setDebtOpen] = useState(false);
  const [colOpen, setColOpen] = useState(false);
  const [editingEv, setEditingEv] = useState<CollateralEvent | null>(null);
  const asset = loan.collateralAsset;
  const btc = prices.btcEur;
  const dropTo = (p: number | null) => (p && btc ? p / btc - 1 : null);

  const saveEvent = (e: CollateralEvent) => {
    const rest = loan.events.filter((x) => x.id !== e.id);
    onUpdate({ events: [...rest, e] });
  };

  // LTV bar: 0 → liquidation, with the margin call marked.
  const scale = loan.liquidationLtv / 100;
  const pos = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;

  return (
    <>
      <section className="card p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">
              {loan.name}
              {loan.platform ? ` · ${loan.platform}` : ""}
            </p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{fmtEur(a.debtEur)}</p>
            <p className="mt-1 text-sm text-muted">
              {fmtAsset(a.debtNow, 2)} {loan.borrowedAsset} em dívida{a.estimated ? " (estimativa)" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            aria-label="Editar empréstimo"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas-soft/60 text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-muted">LTV</span>
            <span className={cn("text-2xl font-semibold tabular-nums", tone && TONE[tone])}>{fmtPct(a.ltv, 2)}</span>
          </div>
          <div className="relative mt-2 h-2.5 rounded-full bg-canvas-soft/70">
            {a.ltv !== null && (
              <div
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full",
                  tone === "danger" ? "bg-danger" : tone === "warn" ? "bg-[#f0a500]" : "bg-[#7bc043]"
                )}
                style={{ width: pos(a.ltv) }}
              />
            )}
            <div className="absolute -top-1 bottom-[-4px] w-0.5 bg-ink/60" style={{ left: pos(loan.marginLtv / 100) }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted">
            <span>0%</span>
            <span>Margin call {loan.marginLtv}%</span>
            <span>Liquidação {loan.liquidationLtv}%</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDebtOpen(true)}
            className="flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-canvas-soft/60 px-3 py-2.5 text-sm font-medium text-ink"
          >
            <RefreshCw className="h-4 w-4" /> Atualizar dívida
          </button>
          <button
            type="button"
            onClick={() => setColOpen(true)}
            className="flex items-center justify-center gap-2 rounded-full bg-elevated px-3 py-2.5 text-sm font-medium text-white"
          >
            <Plus className="h-4 w-4" /> Garantia
          </button>
        </div>
      </section>

      <section className="card grid grid-cols-2 gap-4 p-5">
        <Stat
          label={`Garantia (${asset})`}
          value={fmtAsset(a.collateral, 8)}
          sub={a.collateralEur !== null ? fmtEur(a.collateralEur) : undefined}
        />
        <Stat
          label="É teu (garantia - dívida)"
          value={fmtEur(a.equityEur)}
          tone={a.equityEur !== null && a.equityEur < 0 ? "text-danger" : undefined}
        />
        <Stat label={`Preço ${asset} agora`} value={fmtEur(btc, true)} sub={prices.at ? "atualizado em direto" : undefined} />
        <Stat label="Recebido no início" value={`${fmtAsset(loan.principal, 2)} ${loan.borrowedAsset}`} sub={loan.principalEur ? fmtEur(loan.principalEur) : undefined} />
      </section>

      <section className="card p-5">
        <h2 className="text-base font-semibold tracking-tight">Risco</h2>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <Stat
            label={`Margin call (${loan.marginLtv}%)`}
            value={fmtEur(a.marginPrice, true)}
            sub={dropTo(a.marginPrice) !== null ? `${asset} a cair ${fmtPct(-dropTo(a.marginPrice)!, 0)}` : undefined}
            tone="text-[#d98a00]"
          />
          <Stat
            label={`Liquidação (${loan.liquidationLtv}%)`}
            value={fmtEur(a.liquidationPrice, true)}
            sub={dropTo(a.liquidationPrice) !== null ? `${asset} a cair ${fmtPct(-dropTo(a.liquidationPrice)!, 0)}` : undefined}
            tone="text-danger"
          />
        </div>
        <p className="mt-3 text-xs text-muted">
          Preço do {asset} a que o LTV chega a cada limite com a dívida de hoje. Como os juros fazem a dívida crescer, estes
          preços sobem com o tempo.
        </p>
      </section>

      <section className="card p-5">
        <h2 className="text-base font-semibold tracking-tight">Custos</h2>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <Stat
            label="Juros acumulados"
            value={fmtEur(a.interestEur)}
            sub={`${fmtAsset(a.interest, 2)} ${loan.borrowedAsset}`}
            tone="text-danger"
          />
          <Stat
            label={a.aprIsImplied ? "Taxa anual (calculada)" : "Taxa anual"}
            value={fmtPct(a.apr, 1)}
            sub="juro composto"
          />
          <Stat label="Juros por mês" value={fmtEur(a.monthlyInterestEur)} sub={`${fmtEur(a.yearlyInterestEur, true)} por ano`} />
          <Stat
            label="Garantia extra depositada"
            value={`${fmtAsset(a.topUpAmount, 8)} ${asset}`}
            sub={`${a.topUps.length} ${a.topUps.length === 1 ? "reforço" : "reforços"} · ${fmtEur(a.topUpEur)} na altura`}
          />
        </div>
        {a.collateralChangeEur !== null && (
          <div className="mt-4 rounded-2xl bg-canvas-soft/50 p-3 text-sm">
            <p className="text-ink">
              Puseste <b className="tabular-nums">{fmtEur(a.depositedEur)}</b> em {asset} como garantia, que hoje vale{" "}
              <b className="tabular-nums">{fmtEur(a.collateralEur)}</b> (
              <span className={a.collateralChangeEur < 0 ? "text-danger" : "text-[#4f9a1f]"}>
                {a.collateralChangeEur > 0 ? "+" : ""}
                {fmtEur(a.collateralChangeEur)}
              </span>
              ).
            </p>
            <p className="mt-1 text-xs text-muted">
              Isto é variação de preço do {asset}, não custo do empréstimo: tê-lo-ias igual se o {asset} estivesse na carteira.
              O custo real são os juros.
            </p>
          </div>
        )}
        <div className="mt-3 rounded-2xl bg-canvas-soft/50 p-3 text-sm text-ink">
          Para fechar hoje pagas <b className="tabular-nums">{fmtEur(a.debtEur)}</b> e recebes de volta{" "}
          <b className="tabular-nums">
            {fmtAsset(a.collateral, 8)} {asset}
          </b>
          {a.collateralEur !== null ? ` (${fmtEur(a.collateralEur)})` : ""}.
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-base font-semibold tracking-tight">Movimentos</h2>
        <ul className="mt-2 divide-y divide-card-border">
          {[...a.sorted].reverse().map((e) => {
            const first = a.sorted[0] === e;
            const price = e.eur ? e.eur / e.amount : null;
            return (
              <li key={e.id}>
                <button type="button" onClick={() => setEditingEv(e)} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f7931a]/15 text-[#f7931a]">
                    <Bitcoin className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {e.kind === "withdraw" ? "Levantamento" : first ? "Garantia inicial" : "Reforço de garantia"}
                    </span>
                    <span className="block text-xs text-muted">
                      {shortDate(e.date)}
                      {price ? ` · ${asset} a ${fmtEur(price, true)}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums text-ink">
                      {e.kind === "withdraw" ? "-" : "+"}
                      {fmtAsset(e.amount, 8)}
                    </span>
                    {e.eur != null && <span className="block text-xs tabular-nums text-muted">{fmtEur(e.eur)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
          <li className="flex items-center gap-3 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#2775ca]/15 text-sm font-bold text-[#2775ca]">
              $
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">Empréstimo recebido</span>
              <span className="block text-xs text-muted">{shortDate(loan.startDate)}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-sm font-semibold tabular-nums text-ink">
                {fmtAsset(loan.principal, 2)} {loan.borrowedAsset}
              </span>
              {loan.principalEur != null && (
                <span className="block text-xs tabular-nums text-muted">{fmtEur(loan.principalEur)}</span>
              )}
            </span>
          </li>
        </ul>
      </section>

      <LoanSheet open={editOpen} onClose={() => setEditOpen(false)} loan={loan} onSubmit={onUpdate} onDelete={onRemove} />
      <DebtSheet open={debtOpen} onClose={() => setDebtOpen(false)} loan={loan} onSubmit={(debt, debtDate) => onUpdate({ debt, debtDate })} />
      <CollateralSheet open={colOpen} onClose={() => setColOpen(false)} asset={asset} priceEur={btc} onSubmit={saveEvent} />
      <CollateralSheet
        open={!!editingEv}
        onClose={() => setEditingEv(null)}
        asset={asset}
        event={editingEv}
        priceEur={btc}
        onSubmit={saveEvent}
        onDelete={() => editingEv && onUpdate({ events: loan.events.filter((x) => x.id !== editingEv.id) })}
      />
    </>
  );
}

export function LoanBoard() {
  const { loans, hydrated, error, add, update, remove } = useLoans();
  const prices = usePrices();
  const [addOpen, setAddOpen] = useState(false);

  if (!hydrated) return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;

  return (
    <>
      {error && <div className="card p-4 text-sm text-danger">{error}</div>}
      {prices.btcEur === null && loans.length > 0 && (
        <div className="card p-4 text-sm text-muted">A obter o preço do BTC…</div>
      )}

      {loans.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <Bitcoin className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            Acompanha um empréstimo com garantia em cripto: dívida, LTV em direto, juros e quanto falta para a liquidação.
          </p>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="rounded-full bg-elevated px-5 py-2.5 text-sm font-medium text-white transition active:scale-95"
          >
            Adicionar empréstimo
          </button>
        </div>
      ) : (
        loans.map((l) => (
          <LoanView key={l.id} loan={l} prices={prices} onUpdate={(p) => update(l.id, p)} onRemove={() => remove(l.id)} />
        ))
      )}

      <LoanSheet open={addOpen} onClose={() => setAddOpen(false)} onSubmit={add} />
    </>
  );
}
