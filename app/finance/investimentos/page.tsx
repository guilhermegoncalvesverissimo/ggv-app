import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { SectionTitle } from "@/components/SectionCard";
import { InvestmentsBoard } from "@/components/wallet/InvestmentsBoard";

export default function InvestimentosPage() {
  return (
    <div className="space-y-4 pt-1">
      <Link href="/finance" className="inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Wallet
      </Link>
      <SectionTitle>Investimentos</SectionTitle>
      <p className="-mt-2 text-sm text-ink/60">As tuas posições, quanto puseste e quanto valem hoje.</p>
      <InvestmentsBoard />
    </div>
  );
}
