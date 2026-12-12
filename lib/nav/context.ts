"use client";

import { useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";

// The phone nav follows you inside a section: a page with "things inside"
// (the Wallet with its pages, Viagens with its trips) says here what they are,
// which one is open and how to open another, and the nav then shows only that
// section with them. The left arrow goes back to the usual nav; leaving the
// section puts it back too.

export type NavContextItem = {
  id: string;
  /** Short name shown in the nav while it's the open one. */
  name: string;
  /** A photo; without it, an emoji or icon on a coloured disc, else initials. */
  photo?: string | null;
  emoji?: string;
  color?: string;
  initials?: string;
  icon?: LucideIcon;
  unread?: number;
};

export type NavContext = {
  /** The id of the section's tab in the main nav. */
  section: string;
  /** Section name, shown while no item is open. */
  title: string;
  items: NavContextItem[];
  /** The open item, or null on the section's list. */
  active: string | null;
  /** Opens an item; null goes back to the section's list. */
  onSelect: (id: string | null) => void;
};

let current: NavContext | null = null;
const listeners = new Set<() => void>();

export function setNavContext(c: NavContext | null) {
  current = c;
  listeners.forEach((l) => l());
}

export function useNavContext(): NavContext | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null
  );
}
