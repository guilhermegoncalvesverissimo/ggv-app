export type WatchKind = "movie" | "series";
export type WatchStatus = "want" | "watching" | "done";

export type WatchItem = {
  id: string;
  kind: WatchKind;
  title: string;
  year?: number;
  posterUrl?: string;
  externalId?: string;
  status: WatchStatus;
  rating?: number;
  season?: number;
  episode?: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
};

export type WatchInput = Omit<WatchItem, "id" | "createdAt" | "updatedAt">;

/** A search hit, before it's added to the list. */
export type SearchHit = {
  kind: WatchKind;
  externalId: string;
  title: string;
  year?: number;
  posterUrl?: string;
  genre?: string;
};

export const STATUS_LABEL: Record<WatchStatus, string> = {
  want: "Quero ver",
  watching: "A ver",
  done: "Visto",
};
export const STATUS_ORDER: WatchStatus[] = ["watching", "want", "done"];
