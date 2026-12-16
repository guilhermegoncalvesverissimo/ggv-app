"use client";

import { withShares } from "@/lib/wallet/share";
import { withoutInvestments } from "@/lib/wallet/invest";
import { useMemo, useState } from "react";
import { useWallet } from "@/lib/wallet/useWallet";
import { type Period, currentMonth, isInPeriod } from "@/lib/wallet/period";
import { WalletTiles } from "./WalletTiles";
import { useAssets } from "@/lib/wallet/useAssets";
import { positions, totals } from "@/lib/wallet/portfolio";

/**
 * The wallet landing page is the tile carousel and nothing else.
 *
 * Everything that used to sit under it moved behind a tile rather than being
 * dropped: the balance, sparkline and transaction list are on /finance/transacoes,
 * the category breakdown on /finance/despesas. Keeping them reachable matters -
 * the add-transaction sheet lives with the list, so deleting the section would
 * have left no way to record anything.
 */
export function WalletBoard() {
  const { transactions, budgets, hydrated } = useWallet();
  const [period] = useState<Period>(() => currentMonth());

  const expense = useMemo(() => {
    let sum = 0;
    for (const t of withoutInvestments(withShares(transactions))) {
      if (!isInPeriod(t.date, period)) continue;
      if (t.type === "expense") sum += t.amountCents;
    }
    return sum;
  }, [transactions, period]);

  const { assets } = useAssets();
  const portfolio = useMemo(() => totals(positions(transactions, assets)), [transactions, assets]);

  return (
    <WalletTiles
      expenseCents={hydrated ? expense : 0}
      budgetCount={budgets.length}
      investedCents={hydrated ? portfolio.invested : 0}
      gainCents={portfolio.valuedCount > 0 ? portfolio.gain : null}
    />
  );
}
