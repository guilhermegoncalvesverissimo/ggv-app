/* eslint-disable @next/next/no-img-element -- remote posters from several hosts */
import { Clapperboard, Tv } from "lucide-react";
import type { WatchKind } from "@/lib/series/types";
import { cn } from "@/lib/utils";

export function Poster({ url, kind, title, className }: { url?: string; kind: WatchKind; title: string; className?: string }) {
  if (url) {
    return <img src={url} alt="" loading="lazy" className={cn("aspect-[2/3] w-full rounded-2xl bg-canvas-soft object-cover", className)} />;
  }
  const Icon = kind === "movie" ? Clapperboard : Tv;
  return (
    <div className={cn("flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-2xl bg-canvas-soft p-2 text-center text-muted", className)}>
      <Icon className="h-6 w-6" />
      <span className="line-clamp-3 text-xs font-medium">{title}</span>
    </div>
  );
}
