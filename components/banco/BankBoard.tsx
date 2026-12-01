"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Landmark, RefreshCw, Unlink } from "lucide-react";
import { fetchWallet } from "@/lib/wallet/api";
import type { Account } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

type Link = {
  aspsp_name: string;
  valid_until: string | null;
  accounts: { uid: string; iban?: string; name?: string }[];
  wallet_account: string | null;
  last_sync: string | null;
  last_error: string | null;
};
type Aspsp = { name: string; country: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function BankBoard() {
  const params = useSearchParams();
  const [state, setState] = useState<{ configured: boolean; link: Link | null; missing?: boolean } | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [aspsps, setAspsps] = useState<Aspsp[] | null>(null);
  const [bank, setBank] = useState<Aspsp | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(() => {
    const err = params.get("erro");
    if (err) return { ok: false, text: err };
    if (params.get("ligado")) {
      const n = Number(params.get("novos") ?? 0);
      return { ok: true, text: `Banco ligado. ${n} ${n === 1 ? "movimento novo importado" : "movimentos novos importados"}.` };
    }
    return null;
  });

  const [now, setNow] = useState(0);
  const load = useCallback(
    () =>
      fetch("/api/banco/estado", { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          setState(j);
          setNow(Date.now());
        }),
    []
  );

  useEffect(() => {
    load().catch(() => {});
    fetchWallet()
      .then((w) => setAccounts(w.accounts))
      .catch(() => {});
  }, [load]);

  // Bank list only matters before linking.
  useEffect(() => {
    if (!state?.configured || state.link || aspsps) return;
    fetch("/api/banco/aspsps", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { aspsps?: Aspsp[]; error?: string }) => {
        if (j.error) setMsg({ ok: false, text: j.error });
        const list = j.aspsps ?? [];
        setAspsps(list);
        setBank(list.find((a) => /revolut/i.test(a.name)) ?? list[0] ?? null);
      })
      .catch(() => setAspsps([]));
  }, [state, aspsps]);

  const connect = async () => {
    setBusy("ligar");
    setMsg(null);
    try {
      const r = await fetch("/api/banco/ligar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bank ?? { name: "Revolut", country: "PT" }),
      });
      const j = (await r.json()) as { url?: string; error?: string };
      if (!j.url) throw new Error(j.error ?? `HTTP ${r.status}`);
      window.location.href = j.url;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro" });
      setBusy(null);
    }
  };

  const sync = async () => {
    setBusy("sync");
    setMsg(null);
    try {
      const r = await fetch("/api/banco/sync", { method: "POST" });
      const j = (await r.json()) as { added?: number; error?: string };
      if (j.error) setMsg({ ok: false, text: j.error });
      else {
        const n = j.added ?? 0;
        setMsg({ ok: true, text: n ? `${n} ${n === 1 ? "movimento novo" : "movimentos novos"}.` : "Está tudo em dia." });
      }
      await load();
    } finally {
      setBusy(null);
    }
  };

  const setWallet = async (id: string) => {
    setState((s) => (s?.link ? { ...s, link: { ...s.link, wallet_account: id } } : s));
    await fetch("/api/banco/estado", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAccount: id }),
    });
  };

  const unlink = async () => {
    if (!confirm("Desligar o banco? Os movimentos já importados ficam.")) return;
    setBusy("unlink");
    await fetch("/api/banco/estado", { method: "DELETE" });
    await load();
    setBusy(null);
  };

  if (!state) return <div className="card h-40 animate-pulse" />;

  const link = state.link;
  const daysLeft = link?.valid_until ? Math.ceil((new Date(link.valid_until).getTime() - now) / 86_400_000) : null;
  const target =
    link?.wallet_account ?? accounts.find((a) => /revolut/i.test(a.name))?.id ?? accounts[0]?.id ?? null;

  return (
    <div className="space-y-4">
      {msg && (
        <p className={cn("card p-4 text-sm", msg.ok ? "text-ink" : "text-danger")}>{msg.text}</p>
      )}

      {state.missing && (
        <p className="card p-4 text-sm text-danger">Falta correr o SQL 0019_bank_link.sql no Supabase.</p>
      )}

      {!state.configured && (
        <div className="card space-y-2 p-4 text-sm text-ink">
          <p className="font-semibold">Falta configurar o Enable Banking</p>
          <p className="text-muted">
            Na Vercel, adiciona as variáveis <b>ENABLE_BANKING_APP_ID</b> e <b>ENABLE_BANKING_PRIVATE_KEY</b> (o
            conteúdo do ficheiro .pem) e faz redeploy.
          </p>
        </div>
      )}

      {state.configured && !link && (
        <div className="card space-y-4 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-canvas-soft/60">
              <Landmark className="h-5 w-5 text-ink" />
            </span>
            <p className="text-sm text-muted">
              Liga a tua conta uma vez e todos os movimentos (MB WAY, cartão, transferências) passam a entrar
              sozinhos na Wallet, todos os dias. A ligação dura até 180 dias e depois basta renovar.
            </p>
          </div>

          {aspsps && aspsps.length > 1 && (
            <select
              value={bank ? `${bank.name}|${bank.country}` : ""}
              onChange={(e) => {
                const [name, country] = e.target.value.split("|");
                setBank({ name, country });
              }}
              className="w-full rounded-2xl bg-canvas-soft/50 px-4 py-3 text-sm text-ink"
            >
              {aspsps.map((a) => (
                <option key={`${a.name}|${a.country}`} value={`${a.name}|${a.country}`}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={connect}
            disabled={busy !== null}
            className="w-full rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white transition active:scale-[0.98] disabled:opacity-60"
          >
            {busy === "ligar" ? "A abrir o banco…" : `Ligar ao ${bank?.name ?? "Revolut"}`}
          </button>
        </div>
      )}

      {link && (
        <>
          <div className="card space-y-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-canvas-soft/60">
                <Landmark className="h-5 w-5 text-ink" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{link.aspsp_name} ligado</p>
                <p className="text-xs text-muted">
                  {link.last_sync ? `Última sincronização ${when(link.last_sync)}` : "Ainda não sincronizado"}
                </p>
              </div>
            </div>
            {daysLeft !== null && daysLeft <= 14 && (
              <p className="text-sm text-danger">
                {daysLeft > 0 ? `A autorização expira em ${daysLeft} dias.` : "A autorização expirou."} Desliga e volta a
                ligar para renovar.
              </p>
            )}
            {link.last_error && <p className="text-sm text-danger">{link.last_error}</p>}
            <button
              type="button"
              onClick={sync}
              disabled={busy !== null}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white transition active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-4 w-4", busy === "sync" && "animate-spin")} />
              {busy === "sync" ? "A sincronizar…" : "Sincronizar agora"}
            </button>
          </div>

          {accounts.length > 1 && (
            <div>
              <p className="px-1 pb-2 text-xs font-medium uppercase tracking-wide text-muted">Entram na conta</p>
              <div className="flex flex-wrap gap-2">
                {accounts.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setWallet(a.id)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-sm font-medium transition",
                      target === a.id ? "bg-elevated text-white" : "bg-canvas-soft/50 text-ink"
                    )}
                  >
                    {a.emoji ? `${a.emoji} ` : ""}
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="px-1 text-xs text-muted">
            Sincroniza sozinho todos os dias e sempre que abres a Wallet. Movimentos que já tinhas registado (Apple Pay,
            à mão ou por extrato) com o mesmo valor até 2 dias de diferença não são duplicados.
          </p>

          <button
            type="button"
            onClick={unlink}
            disabled={busy !== null}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-danger transition active:scale-[0.98]"
          >
            <Unlink className="h-4 w-4" /> Desligar banco
          </button>
        </>
      )}
    </div>
  );
}
