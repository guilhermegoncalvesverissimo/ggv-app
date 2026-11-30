"use client";

import { useCallback, useEffect, useState } from "react";
import type { Subscription, SubscriptionInput } from "./types";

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

const tempId = () => `temp_s_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** Optimistic list of active subscriptions, synced with /api/subscricoes. */
export function useSubscriptions() {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setSubs((await api<{ subscriptions: Subscription[] }>("/api/subscricoes")).subscriptions);
    } catch {
      /* keep */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ subscriptions: Subscription[] }>("/api/subscricoes")
      .then((j) => !cancelled && setSubs(j.subscriptions))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Erro"))
      .finally(() => !cancelled && setHydrated(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback((input: SubscriptionInput) => {
    const now = Date.now();
    const optimistic: Subscription = { ...input, id: tempId(), createdAt: now, updatedAt: now };
    setSubs((p) => [...p, optimistic]);
    setError(null);
    api<{ subscription: Subscription }>("/api/subscricoes", { method: "POST", body: JSON.stringify(input) })
      .then(({ subscription }) => setSubs((p) => p.map((x) => (x.id === optimistic.id ? subscription : x))))
      .catch((e: unknown) => {
        setSubs((p) => p.filter((x) => x.id !== optimistic.id));
        setError(e instanceof Error ? e.message : "Não foi possível adicionar");
      });
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<SubscriptionInput>) => {
      setSubs((p) => p.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)));
      if (id.startsWith("temp_")) return;
      api(`/api/subscricoes/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(() => void refetch());
    },
    [refetch]
  );

  const remove = useCallback(
    (id: string) => {
      setSubs((p) => p.filter((x) => x.id !== id));
      if (id.startsWith("temp_")) return;
      api(`/api/subscricoes/${id}`, { method: "DELETE" }).catch(() => void refetch());
    },
    [refetch]
  );

  return { subs, hydrated, error, add, update, remove };
}
