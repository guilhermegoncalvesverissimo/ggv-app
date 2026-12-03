"use client";

import { useCallback, useEffect, useState } from "react";
import type { IncomeSource, IncomeInput } from "./types";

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

const tempId = () => `temp_i_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** Optimistic list of income sources, synced with /api/rendimentos. */
export function useIncome() {
  const [sources, setSources] = useState<IncomeSource[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setSources((await api<{ sources: IncomeSource[] }>("/api/rendimentos")).sources);
    } catch {
      /* keep */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ sources: IncomeSource[] }>("/api/rendimentos")
      .then((j) => !cancelled && setSources(j.sources))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Erro"))
      .finally(() => !cancelled && setHydrated(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback((input: IncomeInput) => {
    const now = Date.now();
    const optimistic: IncomeSource = { ...input, id: tempId(), createdAt: now, updatedAt: now };
    setSources((p) => [...p, optimistic]);
    setError(null);
    api<{ source: IncomeSource }>("/api/rendimentos", { method: "POST", body: JSON.stringify(input) })
      .then(({ source }) => setSources((p) => p.map((x) => (x.id === optimistic.id ? source : x))))
      .catch((e: unknown) => {
        setSources((p) => p.filter((x) => x.id !== optimistic.id));
        setError(e instanceof Error ? e.message : "Não foi possível adicionar");
      });
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<IncomeInput>) => {
      setSources((p) => p.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)));
      if (id.startsWith("temp_")) return;
      api(`/api/rendimentos/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(() => void refetch());
    },
    [refetch]
  );

  const remove = useCallback(
    (id: string) => {
      setSources((p) => p.filter((x) => x.id !== id));
      if (id.startsWith("temp_")) return;
      api(`/api/rendimentos/${id}`, { method: "DELETE" }).catch(() => void refetch());
    },
    [refetch]
  );

  return { sources, hydrated, error, add, update, remove };
}
