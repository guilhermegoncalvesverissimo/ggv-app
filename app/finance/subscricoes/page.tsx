import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { SectionTitle } from "@/components/SectionCard";
import { SubscriptionsBoard } from "@/components/subscriptions/SubscriptionsBoard";

export default function SubscricoesPage() {
  return (
    <div className="space-y-4 pt-1">
      <Link href="/finance" className="inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Wallet
      </Link>
      <SectionTitle>Subscrições</SectionTitle>
      <p className="-mt-2 text-sm text-ink/60">Tudo o que pagas todos os meses ou anos, e quando cobra a seguir.</p>
      <SubscriptionsBoard />
    </div>
  );
}
