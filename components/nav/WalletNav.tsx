"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bitcoin, Briefcase, HandCoins, LineChart, PieChart, Repeat, Target, TrendingDown } from "lucide-react";
import { setNavContext } from "@/lib/nav/context";

// In the Wallet the phone nav becomes the Wallet's own bar: its icon is the
// Wallet home, and each page (Salário, Subscrições…) is one tap away.
const PAGES = [
  { id: "salario", name: "Salário", icon: Briefcase, href: "/finance/salario" },
  { id: "despesas", name: "Despesas", icon: TrendingDown, href: "/finance/despesas" },
  { id: "acertos", name: "Acertos", icon: HandCoins, href: "/finance/acertos" },
  { id: "investimentos", name: "Investimentos", icon: LineChart, href: "/finance/investimentos" },
  { id: "subscricoes", name: "Subscrições", icon: Repeat, href: "/finance/subscricoes" },
  { id: "orcamentos", name: "Orçamentos", icon: PieChart, href: "/finance/budgets" },
  { id: "emprestimo", name: "Empréstimo", icon: Bitcoin, href: "/finance/emprestimo" },
  { id: "cashhunters", name: "CashHunters", icon: Target, href: "/finance/cashhunters" },
];

// Pages reached from another one count as that one.
const PARENT: Record<string, string> = { "/finance/banco": "despesas", "/finance/eventos": "despesas" };

export function WalletNav() {
  const path = usePathname();
  const router = useRouter();
  const active =
    PAGES.find((p) => path === p.href || path.startsWith(`${p.href}/`))?.id ??
    Object.entries(PARENT).find(([pre]) => path === pre || path.startsWith(`${pre}/`))?.[1] ??
    null;

  useEffect(() => {
    setNavContext({
      section: "wallet",
      title: "Wallet",
      items: PAGES.map(({ id, name, icon }) => ({ id, name, icon })),
      active,
      onSelect: (id) => router.push(id ? PAGES.find((p) => p.id === id)!.href : "/finance"),
    });
  }, [active, router]);
  useEffect(() => () => setNavContext(null), []);
  return null;
}
