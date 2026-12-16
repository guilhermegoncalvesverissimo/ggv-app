"use client";

import Link from "next/link";
import { useCashHunters } from "@/lib/cashhunters/useCashHunters";
import { useSubscriptions } from "@/lib/subscriptions/useSubscriptions";
import { useIncome } from "@/lib/income/useIncome";
import { useLoans, usePrices } from "@/lib/loans/useLoans";
import { analyse, fmtEur, fmtPct, ltvTone } from "@/lib/loans/types";
import { monthlyCents } from "@/lib/subscriptions/types";
import { formatCents } from "@/lib/wallet/format";

/**
 * Bento grid at the top of the wallet, in the Go & Grow style.
 *
 *   row 1 ─ wide Salário card + narrow stat card   (2.15 : 1, measured off the print)
 *   row 2 ─ two equal stat cards
 *   row 3 ─ two equal stat cards
 *
 * No horizontal scroll: every card fits inside the page width, so the block
 * sits centred in the column instead of bleeding past the edges.
 *
 * The palette is deliberately fixed rather than themed. These are solid blocks
 * that carry their own contrast, the same way the bottom nav pill stays dark in
 * both themes - letting them follow the light/dark tokens would wash the whole
 * effect out.
 */
const LIME = "#c6f432";
const LIME_SOFT = "#dcf7a0";
const BLUE = "#1e7fd0";
const BLUE_SOFT = "#a5cfec";
const INK = "#0e0e10";

const H = "min-h-[8.75rem]"; // ≈138pt, the card height in the reference

function Tile({
  href,
  bg,
  fg,
  grow = "flex-1",
  className = "",
  children,
}: {
  href: string;
  bg: string;
  fg: string;
  grow?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      style={{ backgroundColor: bg, color: fg }}
      className={`flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] p-4 transition active:scale-[0.98] ${H} ${grow} ${className}`}
    >
      {children}
    </Link>
  );
}

export function WalletTiles({
  expenseCents,
  budgetCount,
  investedCents,
  gainCents,
}: {
  expenseCents: number;
  budgetCount: number;
  /** Money in investments (buys minus withdrawals). */
  investedCents: number;
  /** Current value minus invested, when at least one position has a value. */
  gainCents: number | null;
}) {
  const { campaigns, hydrated } = useCashHunters();
  const { subs } = useSubscriptions();
  const subsMonth = subs.reduce((s, x) => s + monthlyCents(x), 0);
  const { sources, hydrated: incomeHydrated } = useIncome();
  const incomeMonth = sources.reduce((s, x) => s + monthlyCents(x), 0);
  const { loans } = useLoans();
  const prices = usePrices();
  const loan = loans[0];
  const loanStats = loan ? analyse(loan, prices) : null;
  const loanTone = loan && loanStats ? ltvTone(loanStats.ltv, loan) : null;

  const active = campaigns.filter(
    (c) => c.steps.length === 0 || !c.steps.every((s) => s.done)
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1 - wide title card + narrow stat card */}
      <div className="flex gap-3">
        <Tile
          href="/finance/salario"
          bg={LIME}
          fg={INK}
          grow="flex-[2.15]"
          className="justify-between"
        >
          <div className="text-[1.75rem] font-bold leading-[1.05] tracking-tight">Salário</div>
          <div>
            <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">
              {incomeHydrated ? formatCents(incomeMonth) : "-"}
            </div>
            <div className="mt-1.5 text-xs font-bold opacity-70">
              {sources.length === 0
                ? "Adiciona os teus rendimentos"
                : `por mês · ${sources.length} ${sources.length === 1 ? "fonte" : "fontes"}`}
            </div>
          </div>
        </Tile>

        {/* CashHunters - centred, like the "9" card in the reference. */}
        <Tile
          href="/finance/cashhunters"
          bg={BLUE}
          fg="#ffffff"
          className="items-center justify-center text-center"
        >
          {/* The mark is blue-on-white, so it sits in a white badge - the same
              treatment the logo gets in the reference. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cashhunters-mark.jpg"
            alt=""
            className="h-7 w-7 rounded-lg bg-white object-contain p-0.5"
          />
          <div className="mt-1 text-3xl font-bold leading-none tracking-tight tabular-nums">
            {hydrated ? active.length : "-"}
          </div>
          <div className="mt-1 text-[10px] font-bold leading-tight">
            CashHunters
          </div>
        </Tile>
      </div>

      {/* Row 2 */}
      <div className="flex gap-3">
        <Tile
          href="/finance/subscricoes"
          bg={LIME_SOFT}
          fg={INK}
          className="justify-between"
        >
          <div>
            <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">
              {subs.length}
            </div>
            {subs.length > 0 && (
              <div className="mt-1.5 text-xs font-bold tabular-nums opacity-70">
                {formatCents(subsMonth)}/mês
              </div>
            )}
          </div>
          <div className="text-sm font-bold">Subscrições</div>
        </Tile>

        <Tile
          href="/finance/despesas"
          bg={BLUE_SOFT}
          fg={INK}
          className="justify-between"
        >
          <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">
            {formatCents(expenseCents)}
          </div>
          <div className="text-sm font-bold">Despesas</div>
        </Tile>
      </div>

      {/* Row 3 */}
      <div className="flex gap-3">
        <Tile
          href="/finance/investimentos"
          bg={BLUE}
          fg="#ffffff"
          className="justify-between"
        >
          <div>
            <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">
              {formatCents(investedCents, { noCents: investedCents >= 100000 })}
            </div>
            {gainCents != null && gainCents !== 0 && (
              <div className="mt-1.5 text-xs font-bold tabular-nums opacity-80">
                {formatCents(gainCents, { signed: true })}
                {investedCents > 0 ? ` (${gainCents > 0 ? "+" : ""}${((gainCents / investedCents) * 100).toFixed(1).replace(".", ",")}%)` : ""}
              </div>
            )}
          </div>
          <div className="text-sm font-bold">Investido</div>
        </Tile>

        <Tile
          href="/finance/budgets"
          bg={LIME_SOFT}
          fg={INK}
          className="justify-between"
        >
          <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">
            {budgetCount}
          </div>
          <div className="text-sm font-bold">Orçamentos</div>
        </Tile>
      </div>

      {/* Row 4 - crypto-backed loan */}
      <div className="flex gap-3">
        <Tile href="/finance/emprestimo" bg={INK} fg="#ffffff" className="justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="text-sm font-bold">Empréstimo</div>
            {loanStats?.ltv != null && (
              <div
                className="rounded-full px-2.5 py-1 text-xs font-bold tabular-nums"
                style={{
                  backgroundColor: loanTone === "danger" ? "#ff5a5f" : loanTone === "warn" ? "#f0a500" : LIME,
                  color: INK,
                }}
              >
                LTV {fmtPct(loanStats.ltv, 1)}
              </div>
            )}
          </div>
          {loan && loanStats ? (
            <div>
              <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">{fmtEur(loanStats.debtEur)}</div>
              <div className="mt-1.5 text-xs font-bold tabular-nums opacity-70">
                em dívida · juros {fmtEur(loanStats.monthlyInterestEur)}/mês
              </div>
            </div>
          ) : (
            <div className="text-xs font-bold opacity-70">Acompanha o empréstimo com garantia em BTC</div>
          )}
        </Tile>
      </div>
    </div>
  );
}
