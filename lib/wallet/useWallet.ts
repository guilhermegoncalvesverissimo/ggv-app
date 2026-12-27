"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Account, Cover, Debtor, Transaction, WalletEvent } from "./types";
import type { EventInput } from "./events";
import type { Budget } from "./types";
import { type Category, setCustomCategories } from "./categories";
import { normaliseAccountColor } from "./colors";
import { applyMerges, ownAmount } from "./merge";
import {
  createAccount,
  createCategory,
  createTransaction,
  deleteAccount,
  deleteCategory,
  deleteTransaction,
  assignToEvent,
  createWalletEvent,
  deleteWalletEvent,
  patchWalletEvent,
  fetchWallet,
  patchAccount,
  patchTransaction,
  upsertBudget,
} from "./api";

const LEGACY_KEY = "ggv:wallet:v2";
const MIGRATED_FLAG = "ggv:wallet:migrated";

type LegacyState = { accounts?: Account[]; transactions?: Transaction[] };

function tempId(prefix: string): string {
  return `temp_${prefix}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function readLegacy(): LegacyState {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LegacyState;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function hasMigrated(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(MIGRATED_FLAG) === "true";
  } catch {
    return false;
  }
}

function markMigrated() {
  try {
    window.localStorage.setItem(MIGRATED_FLAG, "true");
  } catch {
    /* ignore */
  }
}

/** Push legacy localStorage wallet into Supabase. Accounts get new server
 *  ids, so transactions are remapped via an old→new id table. */
async function migrateLegacy(): Promise<void> {
  const legacy = readLegacy();
  const accounts = legacy.accounts ?? [];
  const transactions = legacy.transactions ?? [];
  const idMap = new Map<string, string>();

  for (const a of accounts) {
    try {
      const created = await createAccount({
        name: a.name,
        color: normaliseAccountColor(a.color),
        emoji: a.emoji,
        createdAt: a.createdAt,
      });
      idMap.set(a.id, created.id);
    } catch {
      /* skip this account; its transactions will be dropped below */
    }
  }

  for (const t of transactions) {
    const newAccountId = idMap.get(t.accountId);
    if (!newAccountId) continue;
    try {
      await createTransaction({
        accountId: newAccountId,
        type: t.type,
        amountCents: t.amountCents,
        category: t.category,
        note: t.note,
        date: t.date,
        createdAt: t.createdAt,
      });
    } catch {
      /* skip and continue */
    }
  }
  markMigrated();
}

export function useWallet() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  // Latest raw list for callbacks that need it (merged rows included).
  const rawRef = useRef<Transaction[]>([]);
  useEffect(() => {
    rawRef.current = transactions;
  }, [transactions]);
  // What the app shows: merged transactions folded into their main one.
  const view = useMemo(() => applyMerges(transactions), [transactions]);
  const [customCategories, setCustomCats] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [events, setEvents] = useState<WalletEvent[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const reconcileScheduled = useRef(false);

  // Keep the module registry in sync so categoryById/categoriesFor resolve
  // custom categories everywhere without prop drilling.
  const applyCats = useCallback((cats: Category[]) => {
    setCustomCats(cats);
    setCustomCategories(cats);
  }, []);

  const refetch = useCallback(async () => {
    try {
      const w = await fetchWallet();
      setAccounts(w.accounts);
      setTransactions(w.transactions);
      applyCats(w.categories);
      setBudgets(w.budgets);
      setEvents(w.events);
    } catch {
      /* api.ts redirects on 401; keep optimistic state otherwise */
    }
  }, [applyCats]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const w = await fetchWallet();
        if (cancelled) return;

        const legacy = readLegacy();
        const legacyHasData = (legacy.accounts ?? []).length > 0;

        if (w.accounts.length === 0 && !hasMigrated() && legacyHasData) {
          await migrateLegacy();
          const fresh = await fetchWallet();
          if (cancelled) return;
          setAccounts(fresh.accounts);
          setTransactions(fresh.transactions);
          applyCats(fresh.categories);
          setBudgets(fresh.budgets);
          setEvents(fresh.events);
        } else {
          markMigrated();
          setAccounts(w.accounts);
          setTransactions(w.transactions);
          applyCats(w.categories);
          setBudgets(w.budgets);
          setEvents(w.events);
        }
      } catch {
        /* swallow - 401 redirects, other errors leave empty */
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Pull fresh bank movements (throttled server side) and show them if any.
  useEffect(() => {
    if (!hydrated) return;
    fetch("/api/banco/sync?auto=1", { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { added?: number } | null) => {
        if (j?.added) void refetch();
      })
      .catch(() => {});
  }, [hydrated, refetch]);

  const scheduleReconcile = useCallback(() => {
    if (reconcileScheduled.current) return;
    reconcileScheduled.current = true;
    setTimeout(() => {
      reconcileScheduled.current = false;
      void refetch();
    }, 300);
  }, [refetch]);

  const addAccount = useCallback(
    (input: { name: string; color: string; emoji?: string }): Account | null => {
      const trimmed = input.name.trim();
      if (!trimmed) return null;
      const optimistic: Account = {
        id: tempId("a"),
        name: trimmed,
        color: input.color,
        emoji: input.emoji?.trim() || undefined,
        createdAt: Date.now(),
      };
      setAccounts((prev) => [...prev, optimistic]);

      void (async () => {
        try {
          const created = await createAccount({
            name: trimmed,
            color: input.color,
            emoji: input.emoji,
          });
          setAccounts((prev) =>
            prev.map((a) => (a.id === optimistic.id ? created : a))
          );
          // Re-point any optimistic transactions created against the temp id.
          setTransactions((prev) =>
            prev.map((t) =>
              t.accountId === optimistic.id
                ? { ...t, accountId: created.id }
                : t
            )
          );
        } catch {
          setAccounts((prev) => prev.filter((a) => a.id !== optimistic.id));
        }
      })();

      return optimistic;
    },
    []
  );

  const renameAccount = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setAccounts((prev) =>
        prev.map((a) => (a.id === id ? { ...a, name: trimmed } : a))
      );
      if (id.startsWith("temp_")) return;
      void (async () => {
        try {
          await patchAccount(id, { name: trimmed });
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  const removeAccount = useCallback(
    (id: string) => {
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      setTransactions((prev) => prev.filter((t) => t.accountId !== id));
      if (id.startsWith("temp_")) return;
      void (async () => {
        try {
          await deleteAccount(id);
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  const addTransaction = useCallback(
    (
      tx: Omit<Transaction, "id" | "createdAt" | "eventId" | "covers"> & {
        eventId?: string | null;
        covers?: Cover[] | null;
      }
    ) => {
      const optimistic: Transaction = {
        ...tx,
        eventId: tx.eventId ?? undefined,
        covers: undefined,
        id: tempId("t"),
        createdAt: Date.now(),
      };
      setTransactions((prev) => [...prev, optimistic]);

      void (async () => {
        // Wait briefly if the account is still a temp id (account being created).
        let accountId = tx.accountId;
        if (accountId.startsWith("temp_")) {
          await new Promise((r) => setTimeout(r, 400));
          // Re-read: the addAccount reconcile may have rewritten our accountId.
          const live = await new Promise<string | null>((resolve) => {
            setTransactions((prev) => {
              const found = prev.find((t) => t.id === optimistic.id);
              resolve(found ? found.accountId : null);
              return prev;
            });
          });
          if (live && !live.startsWith("temp_")) accountId = live;
          else {
            // Account never settled - drop the optimistic tx.
            setTransactions((prev) =>
              prev.filter((t) => t.id !== optimistic.id)
            );
            return;
          }
        }

        try {
          const created = await createTransaction({
            accountId,
            type: tx.type,
            amountCents: tx.amountCents,
            category: tx.category,
            note: tx.note,
            date: tx.date,
            eventId: tx.eventId ?? undefined,
            splitOf: tx.splitOf && !tx.splitOf.startsWith("temp_") ? tx.splitOf : undefined,
          });
          setTransactions((prev) =>
            prev.map((t) => (t.id === optimistic.id ? created : t))
          );
        } catch {
          setTransactions((prev) =>
            prev.filter((t) => t.id !== optimistic.id)
          );
        }
      })();
    },
    []
  );

  const updateTransaction = useCallback(
    (
      id: string,
      patch: {
        accountId?: string;
        type?: "income" | "expense";
        amountCents?: number;
        category?: string;
        note?: string;
        date?: string;
        eventId?: string | null;
        covers?: Cover[] | null;
        asset?: string | null;
        debtors?: Debtor[] | null;
      }
    ) => {
      // On a merged transaction the amount edited is the total: store only its own part.
      const raw = rawRef.current;
      const self = raw.find((t) => t.id === id);
      if (self && patch.amountCents !== undefined && raw.some((k) => k.mergedInto === id))
        patch = { ...patch, amountCents: ownAmount(raw, { ...self, type: patch.type ?? self.type }, patch.amountCents) };
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                ...patch,
                note: "note" in patch ? patch.note : t.note,
                eventId: "eventId" in patch ? patch.eventId ?? undefined : t.eventId,
                covers: "covers" in patch ? patch.covers ?? undefined : t.covers,
                asset: "asset" in patch ? patch.asset ?? undefined : t.asset,
                debtors: "debtors" in patch ? patch.debtors ?? undefined : t.debtors,
                edited:
                  t.edited ||
                  ["accountId", "type", "amountCents", "category", "note", "date"].some(
                    (k) => k in patch && (patch as Record<string, unknown>)[k] !== (t as Record<string, unknown>)[k]
                  ) ||
                  undefined,
              }
            : t
        )
      );
      if (id.startsWith("temp_")) return;
      void (async () => {
        try {
          await patchTransaction(id, patch);
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  const removeTransaction = useCallback(
    (id: string) => {
      // Deleting a merged transaction deletes what was merged into it too.
      const ids = [id, ...rawRef.current.filter((t) => t.mergedInto === id).map((t) => t.id)];
      setTransactions((prev) => prev.filter((t) => !ids.includes(t.id)));
      if (id.startsWith("temp_")) return;
      void (async () => {
        try {
          // Children first: the parent's delete would otherwise un-merge them.
          for (const x of ids.slice(1)) await deleteTransaction(x);
          await deleteTransaction(id);
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  /**
   * Joins transactions into `mainId`: the others are folded into it (kept,
   * hidden) and the main one takes the category / note / date given. Ones
   * already merged elsewhere come along with their own merged rows.
   */
  const mergeTransactions = useCallback(
    (mainId: string, otherIds: string[], patch: { category?: string; note?: string; date?: string }) => {
      const raw = rawRef.current;
      const others = new Set(otherIds.filter((x) => x !== mainId && !x.startsWith("temp_")));
      // Rows merged into any of the others move to the main one as well.
      for (const t of raw) if (t.mergedInto && others.has(t.mergedInto)) others.add(t.id);
      if (mainId.startsWith("temp_") || others.size === 0) return;
      setTransactions((prev) =>
        prev.map((t) =>
          others.has(t.id)
            ? { ...t, mergedInto: mainId }
            : t.id === mainId
              ? { ...t, ...patch, note: "note" in patch ? patch.note : t.note, mergedInto: undefined }
              : t
        )
      );
      void (async () => {
        try {
          for (const x of others) await patchTransaction(x, { mergedInto: mainId });
          await patchTransaction(mainId, { ...patch, mergedInto: null });
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  /**
   * Links transactions as the parts of one split (for splits made before the
   * link was kept): the others point at `rootId`. null unlinks every part.
   */
  const linkSplit = useCallback(
    (rootId: string, partIds: string[] | null) => {
      const raw = rawRef.current;
      const ids =
        partIds === null
          ? raw.filter((t) => t.splitOf === rootId).map((t) => t.id)
          : partIds.filter((x) => x !== rootId && !x.startsWith("temp_"));
      if (ids.length === 0 || rootId.startsWith("temp_")) return;
      const to = partIds === null ? undefined : rootId;
      setTransactions((prev) =>
        prev.map((t) =>
          ids.includes(t.id) ? { ...t, splitOf: to } : t.id === rootId && to ? { ...t, splitOf: undefined } : t
        )
      );
      void (async () => {
        try {
          for (const x of ids) await patchTransaction(x, { splitOf: to ?? null });
          if (to) await patchTransaction(rootId, { splitOf: null });
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  /**
   * Undoes one reimbursement link: the income stops paying that expense. If
   * it pays nothing else any more, it goes back to an ordinary income.
   */
  const unlinkCover = useCallback(
    (incomeId: string, expenseId: string) => {
      const inc = rawRef.current.find((t) => t.id === incomeId);
      if (!inc) return;
      // A link may point at a transaction later merged into the one on show.
      const folded = new Set([
        expenseId,
        ...rawRef.current.filter((t) => t.mergedInto === expenseId).map((t) => t.id),
      ]);
      const rest = (inc.covers ?? []).filter((c) => !folded.has(c.txId));
      updateTransaction(incomeId, {
        covers: rest.length ? rest : null,
        ...(rest.length === 0 && inc.category === "refund" ? { category: "other-income" } : {}),
      });
    },
    [updateTransaction]
  );

  /**
   * Undoes a split: the parts' amounts go back into the original transaction
   * and the parts (made in the app, never bank movements) are deleted.
   * Reimbursements that paid a part now pay the original.
   */
  const undoSplit = useCallback(
    (rootId: string) => {
      const raw = rawRef.current;
      const root = raw.find((t) => t.id === rootId);
      const parts = raw.filter((t) => t.splitOf === rootId);
      if (!root || parts.length === 0) return;
      const partIds = new Set(parts.map((p) => p.id));
      for (const inc of raw) {
        if (!inc.covers?.some((c) => partIds.has(c.txId))) continue;
        updateTransaction(inc.id, {
          covers: inc.covers.map((c) => (partIds.has(c.txId) ? { ...c, txId: rootId } : c)),
        });
      }
      const total = parts.reduce((s, p) => s + (p.type === root.type ? p.amountCents : -p.amountCents), root.amountCents);
      updateTransaction(rootId, { amountCents: Math.max(0, total) });
      for (const p of parts) removeTransaction(p.id);
    },
    [updateTransaction, removeTransaction]
  );

  /** Puts one part of a split back into the original (its amount, its reimbursements). */
  const undoSplitPart = useCallback(
    (partId: string) => {
      const raw = rawRef.current;
      const part = raw.find((t) => t.id === partId);
      const root = part?.splitOf ? raw.find((t) => t.id === part.splitOf) : undefined;
      if (!part || !root) return;
      for (const inc of raw)
        if (inc.covers?.some((c) => c.txId === partId))
          updateTransaction(inc.id, {
            covers: inc.covers.map((c) => (c.txId === partId ? { ...c, txId: root.id } : c)),
          });
      const total = root.amountCents + (part.type === root.type ? part.amountCents : -part.amountCents);
      updateTransaction(root.id, { amountCents: Math.max(0, total) });
      removeTransaction(partId);
    },
    [updateTransaction, removeTransaction]
  );

  /** Takes one transaction out of a merge: it shows on its own again. */
  const unmergeOne = useCallback(
    (childId: string) => {
      if (!rawRef.current.some((t) => t.id === childId && t.mergedInto)) return;
      setTransactions((prev) => prev.map((t) => (t.id === childId ? { ...t, mergedInto: undefined } : t)));
      void patchTransaction(childId, { mergedInto: null }).catch(() => scheduleReconcile());
    },
    [scheduleReconcile]
  );

  /** Undoes a merge: everything folded into `mainId` shows on its own again. */
  const unmergeTransaction = useCallback(
    (mainId: string) => {
      const kids = rawRef.current.filter((t) => t.mergedInto === mainId).map((t) => t.id);
      if (kids.length === 0) return;
      setTransactions((prev) => prev.map((t) => (kids.includes(t.id) ? { ...t, mergedInto: undefined } : t)));
      void (async () => {
        try {
          for (const x of kids) await patchTransaction(x, { mergedInto: null });
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  const addCategory = useCallback(
    (input: {
      label: string;
      emoji: string;
      type: "income" | "expense";
    }): Category | null => {
      const label = input.label.trim();
      const emoji = input.emoji.trim();
      if (!label || !emoji) return null;
      const optimistic: Category = {
        id: tempId("c"),
        label,
        emoji,
        type: input.type,
        custom: true,
      };
      setCustomCats((prev) => {
        const next = [...prev, optimistic];
        setCustomCategories(next);
        return next;
      });

      void (async () => {
        try {
          const created = await createCategory({
            label,
            emoji,
            type: input.type,
          });
          setCustomCats((prev) => {
            const next = prev.map((c) =>
              c.id === optimistic.id ? created : c
            );
            setCustomCategories(next);
            return next;
          });
        } catch {
          setCustomCats((prev) => {
            const next = prev.filter((c) => c.id !== optimistic.id);
            setCustomCategories(next);
            return next;
          });
        }
      })();

      return optimistic;
    },
    []
  );

  const removeCategory = useCallback(
    (id: string) => {
      setCustomCats((prev) => {
        const next = prev.filter((c) => c.id !== id);
        setCustomCategories(next);
        return next;
      });
      if (id.startsWith("temp_")) return;
      void (async () => {
        try {
          await deleteCategory(id);
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  /** Set (or clear, when amountCents<=0) a category's monthly budget. */
  const setBudget = useCallback(
    (category: string, amountCents: number) => {
      setBudgets((prev) => {
        const without = prev.filter((b) => b.category !== category);
        return amountCents > 0
          ? [...without, { category, amountCents }]
          : without;
      });
      void (async () => {
        try {
          await upsertBudget(category, amountCents);
        } catch {
          scheduleReconcile();
        }
      })();
    },
    [scheduleReconcile]
  );

  const addEvent = useCallback(
    (input: EventInput, onCreated?: (e: WalletEvent) => void) => {
      const optimistic: WalletEvent = { ...input, id: tempId("e"), createdAt: Date.now() };
      setEvents((prev) => [optimistic, ...prev]);
      void (async () => {
        try {
          const created = await createWalletEvent(input);
          setEvents((prev) => prev.map((e) => (e.id === optimistic.id ? created : e)));
          onCreated?.(created);
        } catch (err) {
          setEvents((prev) => prev.filter((e) => e.id !== optimistic.id));
          alert(err instanceof Error ? err.message : "Não foi possível criar o evento");
        }
      })();
    },
    []
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<EventInput>) => {
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
      if (id.startsWith("temp_")) return;
      void patchWalletEvent(id, patch).catch(() => scheduleReconcile());
    },
    [scheduleReconcile]
  );

  /** Deletes the event; its transactions stay, just ungrouped. */
  const removeEvent = useCallback(
    (id: string) => {
      setEvents((prev) => prev.filter((e) => e.id !== id));
      setTransactions((prev) =>
        prev.map((t) => (t.eventId === id ? { ...t, eventId: undefined } : t))
      );
      if (id.startsWith("temp_")) return;
      void deleteWalletEvent(id).catch(() => scheduleReconcile());
    },
    [scheduleReconcile]
  );

  const setEventTransactions = useCallback(
    (eventId: string, change: { add: string[]; remove: string[] }) => {
      const add = new Set(change.add);
      const remove = new Set(change.remove);
      setTransactions((prev) =>
        prev.map((t) =>
          add.has(t.id)
            ? { ...t, eventId }
            : remove.has(t.id) && t.eventId === eventId
              ? { ...t, eventId: undefined }
              : t
        )
      );
      void assignToEvent(eventId, change).catch(() => scheduleReconcile());
    },
    [scheduleReconcile]
  );

  return {
    events,
    addEvent,
    updateEvent,
    removeEvent,
    setEventTransactions,
    accounts,
    transactions: view,
    customCategories,
    budgets,
    hydrated,
    addAccount,
    renameAccount,
    removeAccount,
    addTransaction,
    updateTransaction,
    removeTransaction,
    mergeTransactions,
    unmergeTransaction,
    linkSplit,
    unlinkCover,
    undoSplit,
    undoSplitPart,
    unmergeOne,
    setBudget,
    addCategory,
    removeCategory,
  };
}
