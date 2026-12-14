"use client";

import { useCallback, useEffect, useState } from "react";
import type { Cloth, ClothInput } from "./types";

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

const tempId = () => `temp_c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** Optimistic list of clothes, synced with /api/roupa. */
export function useClothes() {
  const [clothes, setClothes] = useState<Cloth[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setClothes((await api<{ clothes: Cloth[] }>("/api/roupa")).clothes);
    } catch {
      /* keep */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ clothes: Cloth[] }>("/api/roupa")
      .then((j) => !cancelled && setClothes(j.clothes))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Erro"))
      .finally(() => !cancelled && setHydrated(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback((input: ClothInput) => {
    const now = Date.now();
    const optimistic: Cloth = { ...input, id: tempId(), createdAt: now, updatedAt: now };
    setClothes((p) => [optimistic, ...p]);
    setError(null);
    api<{ cloth: Cloth }>("/api/roupa", { method: "POST", body: JSON.stringify(input) })
      .then(({ cloth }) => setClothes((p) => p.map((x) => (x.id === optimistic.id ? cloth : x))))
      .catch((e: unknown) => {
        setClothes((p) => p.filter((x) => x.id !== optimistic.id));
        setError(e instanceof Error ? e.message : "Não foi possível adicionar");
      });
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<ClothInput>) => {
      setClothes((p) => p.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)));
      if (id.startsWith("temp_")) return;
      api(`/api/roupa/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(() => void refetch());
    },
    [refetch]
  );

  const remove = useCallback(
    (id: string) => {
      setClothes((p) => p.filter((x) => x.id !== id));
      if (id.startsWith("temp_")) return;
      api(`/api/roupa/${id}`, { method: "DELETE" }).catch(() => void refetch());
    },
    [refetch]
  );

  return { clothes, hydrated, error, add, update, remove };
}
