import { SectionTitle } from "@/components/SectionCard";
import { SeriesBoard } from "@/components/series/SeriesBoard";

export default function SeriesPage() {
  return (
    <div className="space-y-4 pt-1">
      <SectionTitle>Séries e filmes</SectionTitle>
      <p className="-mt-2 text-sm text-ink/60">O que queres ver, o que estás a ver e o que já viste.</p>
      <SeriesBoard />
    </div>
  );
}
