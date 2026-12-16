"use client";

import { useCallback, useEffect, useState } from "react";
import type { AssetValue } from "./invest";

/** Current values of the investment positions, from /api/investimentos. */
export function useAssets() {
  const [assets, setAssets] = useState<AssetValue[]>([]);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/investimentos", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { assets?: AssetValue[]; missing?: boolean }) => {
        if (!alive) return;
        setAssets(j.assets ?? []);
        setMissing(!!j.missing);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setValue = useCallback((name: string, valueCents: number | null) => {
    setAssets((p) => {
      const rest = p.filter((a) => a.name !== name);
      return [...rest, { name, valueCents: valueCents ?? undefined, valuedAt: new Date().toISOString() }];
    });
    setError(null);
    fetch("/api/investimentos", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, valueCents }),
    })
      .then(async (r) => {
        if (!r.ok) setError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${r.status}`);
      })
      .catch(() => setError("Não foi possível guardar"));
  }, []);

  return { assets, missing, error, setValue };
}
