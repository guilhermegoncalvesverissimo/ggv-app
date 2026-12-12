"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTrips } from "@/lib/viagens/useTrips";
import { setNavContext } from "@/lib/nav/context";

// In Viagens the phone nav becomes the trips' bar: the plane is the list,
// each trip (its emoji on its colour) opens it, next ones first.
export function TripsNav() {
  const path = usePathname();
  const router = useRouter();
  const { trips } = useTrips();
  const open = /^\/viagens\/([^/]+)/.exec(path)?.[1] ?? null;

  // Upcoming / current trips first, then the rest most recent first.
  const today = new Date().toISOString().slice(0, 10);
  const items = [...trips]
    .filter((t) => !t.id.startsWith("temp_"))
    .sort((a, b) => {
      const af = (a.endDate ?? a.startDate ?? "") >= today;
      const bf = (b.endDate ?? b.startDate ?? "") >= today;
      if (af !== bf) return af ? -1 : 1;
      const ad = a.startDate ?? "";
      const bd = b.startDate ?? "";
      return af ? ad.localeCompare(bd) : bd.localeCompare(ad);
    })
    .map((t) => ({ id: t.id, name: t.name, emoji: t.emoji, color: t.color }));
  // The list comes new on every fetch: only tell the nav when it really changes.
  const sig = JSON.stringify(items);

  useEffect(() => {
    const list = JSON.parse(sig) as typeof items;
    setNavContext({
      section: "viagens",
      title: "Viagens",
      items: list,
      active: open && list.some((i) => i.id === open) ? open : null,
      onSelect: (id) => router.push(id ? `/viagens/${id}` : "/viagens"),
    });
  }, [sig, open, router]);
  useEffect(() => () => setNavContext(null), []);
  return null;
}
