import { SectionTitle } from "@/components/SectionCard";
import { RoupaBoard } from "@/components/roupa/RoupaBoard";

export default function RoupaPage() {
  return (
    <div className="space-y-4 pt-1">
      <SectionTitle>Roupa</SectionTitle>
      <p className="-mt-2 text-sm text-ink/60">Ideias de roupa que queres comprar.</p>
      <RoupaBoard />
    </div>
  );
}
