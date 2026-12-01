import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { SectionTitle } from "@/components/SectionCard";
import { BankBoard } from "@/components/banco/BankBoard";

export default function BancoPage() {
  return (
    <div className="space-y-4 pt-1">
      <Link href="/finance/despesas" className="inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Despesas
      </Link>
      <SectionTitle>Ligação ao banco</SectionTitle>
      <Suspense fallback={<div className="card h-40 animate-pulse" />}>
        <BankBoard />
      </Suspense>
    </div>
  );
}
