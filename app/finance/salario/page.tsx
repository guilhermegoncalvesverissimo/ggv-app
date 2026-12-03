import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { SectionTitle } from "@/components/SectionCard";
import { IncomeBoard } from "@/components/income/IncomeBoard";

export default function SalarioPage() {
  return (
    <div className="space-y-4 pt-1">
      <Link
        href="/finance"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-ink"
      >
        <ChevronLeft className="h-4 w-4" /> Wallet
      </Link>
      <SectionTitle>Salário</SectionTitle>
      <p className="-mt-2 text-sm text-ink/60">As tuas fontes de rendimento e quanto recebes de cada uma.</p>
      <IncomeBoard />
    </div>
  );
}
