"use client";

import { useCallback, useEffect, useState } from "react";
import type { Loan, LoanInput, Prices } from "./types";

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

const tempId = () => `temp_l_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** Optimistic list of loans, synced with /api/emprestimos. */
export function useLoans() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setLoans((await api<{ loans: Loan[] }>("/api/emprestimos")).loans);
    } catch {
      /* keep */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ loans: Loan[] }>("/api/emprestimos")
      .then((j) => !cancelled && setLoans(j.loans))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Erro"))
      .finally(() => !cancelled && setHydrated(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback((input: LoanInput) => {
    const now = Date.now();
    const optimistic: Loan = { ...input, id: tempId(), createdAt: now, updatedAt: now };
    setLoans((p) => [...p, optimistic]);
    setError(null);
    api<{ loan: Loan }>("/api/emprestimos", { method: "POST", body: JSON.stringify(input) })
      .then(({ loan }) => setLoans((p) => p.map((x) => (x.id === optimistic.id ? loan : x))))
      .catch((e: unknown) => {
        setLoans((p) => p.filter((x) => x.id !== optimistic.id));
        setError(e instanceof Error ? e.message : "Não foi possível adicionar");
      });
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<LoanInput>) => {
      setLoans((p) => p.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)));
      if (id.startsWith("temp_")) return;
      api(`/api/emprestimos/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(() => void refetch());
    },
    [refetch]
  );

  const remove = useCallback(
    (id: string) => {
      setLoans((p) => p.filter((x) => x.id !== id));
      if (id.startsWith("temp_")) return;
      api(`/api/emprestimos/${id}`, { method: "DELETE" }).catch(() => void refetch());
    },
    [refetch]
  );

  return { loans, hydrated, error, add, update, remove };
}

/** Live BTC/USDC prices in €, refreshed every 2 minutes while the page is open. */
export function usePrices(): Prices {
  const [p, setP] = useState<Prices>({ btcEur: null, usdcEur: null });
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/precos", { cache: "no-store" })
        .then((r) => r.json())
        .then((j: Prices) => alive && setP(j))
        .catch(() => {});
    load();
    const t = setInterval(load, 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return p;
}
