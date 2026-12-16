import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { SectionTitle } from "@/components/SectionCard";
import { SettlementsBoard } from "@/components/wallet/SettlementsBoard";

export default function AcertosPage() {
  return (
    <div className="space-y-4 pt-1">
      <Link href="/finance" className="inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Wallet
      </Link>
      <SectionTitle>Acertos</SectionTitle>
      <p className="-mt-2 text-sm text-ink/60">O que te devolveram, quem e de que despesas.</p>
      <SettlementsBoard />
    </div>
  );
}
