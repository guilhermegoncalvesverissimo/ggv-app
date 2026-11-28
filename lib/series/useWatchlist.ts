"use client";

import { useCallback, useEffect, useState } from "react";
import type { WatchInput, WatchItem } from "./types";

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (r.status === 401) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new Error("Unauthorized");
  }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j;
}

const tempId = () => `temp_w_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** Optimistic watchlist, synced with /api/series (same pattern as projects). */
export function useWatchlist() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setItems((await api<{ items: WatchItem[] }>("/api/series")).items);
    } catch {
      /* keep what we have */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ items: WatchItem[] }>("/api/series")
      .then((j) => !cancelled && setItems(j.items))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Erro"))
      .finally(() => !cancelled && setHydrated(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback((input: WatchInput) => {
    const now = Date.now();
    const optimistic: WatchItem = { ...input, id: tempId(), createdAt: now, updatedAt: now };
    setItems((prev) => [optimistic, ...prev]);
    setError(null);
    api<{ item: WatchItem }>("/api/series", { method: "POST", body: JSON.stringify(input) })
      .then(({ item }) => setItems((prev) => prev.map((x) => (x.id === optimistic.id ? item : x))))
      .catch((e: unknown) => {
        setItems((prev) => prev.filter((x) => x.id !== optimistic.id));
        setError(e instanceof Error ? e.message : "Não foi possível adicionar");
      });
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<WatchInput>) => {
      setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)));
      if (id.startsWith("temp_")) return;
      api(`/api/series/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(() => void refetch());
    },
    [refetch]
  );

  const remove = useCallback(
    (id: string) => {
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (id.startsWith("temp_")) return;
      api(`/api/series/${id}`, { method: "DELETE" }).catch(() => void refetch());
    },
    [refetch]
  );

  return { items, hydrated, error, add, update, remove };
}
