"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { History, Layers, Plus, Split, X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { type Category, categoriesFor } from "@/lib/wallet/categories";
import { formatCents, parseAmountToCents, todayIso } from "@/lib/wallet/format";
import { categoryById } from "@/lib/wallet/categories";
import type { Account, Cover, Transaction, TxType, WalletEvent } from "@/lib/wallet/types";
import { singleEmoji } from "@/lib/emoji";
import { SplitTransactionSheet } from "./SplitTransactionSheet";
import { ReimburseSheet } from "./ReimburseSheet";

type TxPayload = {
  accountId: string;
  type: TxType;
  amountCents: number;
  category: string;
  note?: string;
  date: string;
  /** null clears it (edit mode). */
  eventId?: string | null;
  /** Income: the expenses it pays back (null clears). */
  covers?: Cover[] | null;
  /** New part made by "Dividir": the transaction it came from. */
  splitOf?: string;
};

export function AddTransactionSheet({
  open,
  onClose,
  onAdd,
  onEdit,
  onDelete,
  editing,
  onAddCategory,
  customCategories,
  accounts,
  defaultAccountId,
  events = [],
  defaultEventId,
  transactions,
  onUnmerge,
  onUnlinkSplit,
  onUnlinkCover,
  onUndoSplit,
  onUndoSplitPart,
  onUnmergeOne,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (tx: TxPayload) => void;
  /** Called instead of onAdd when `editing` is set. */
  onEdit?: (id: string, patch: TxPayload) => void;
  /** Delete the transaction being edited. */
  onDelete?: (id: string) => void;
  /** When set, the sheet is in edit mode and prefills from this transaction. */
  editing?: Transaction | null;
  onAddCategory: (input: {
    label: string;
    emoji: string;
    type: TxType;
  }) => Category | null;
  /** Passed so the category list recomputes when a custom one is added. */
  customCategories: Category[];
  accounts: Account[];
  defaultAccountId: string;
  /** When given, the sheet offers to put the transaction in an event. */
  events?: WalletEvent[];
  defaultEventId?: string;
  /** All transactions: enables "Reembolso de" on an income being edited. */
  transactions?: Transaction[];
  /** Splits a merged transaction back into the ones it joined. */
  onUnmerge?: (id: string) => void;
  /** Forgets that these transactions are parts of one split (amounts stay). */
  onUnlinkSplit?: (rootId: string) => void;
  /** Undoes one reimbursement link: income `incomeId` no longer pays expense `expenseId`. */
  onUnlinkCover?: (incomeId: string, expenseId: string) => void;
  /** Undoes a split: the parts go back into the original transaction. */
  onUndoSplit?: (rootId: string) => void;
  /** Puts one part of a split back into the original. */
  onUndoSplitPart?: (partId: string) => void;
  /** Takes one transaction out of a merge. */
  onUnmergeOne?: (childId: string) => void;
}) {
  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayIso());
  const [accountId, setAccountId] = useState<string>(defaultAccountId);
  const [eventId, setEventId] = useState<string | null>(defaultEventId ?? null);
  const [splitting, setSplitting] = useState<Transaction | null>(null);
  const [reimbursing, setReimbursing] = useState<Transaction | null>(null);
  // The split this transaction belongs to (live, so linking shows at once).
  const splitRoot = (() => {
    if (!editing || !transactions) return null;
    const live = transactions.find((t) => t.id === editing.id) ?? editing;
    const root = live.splitOf ?? live.id;
    return transactions.some((t) => t.splitOf === root) ? root : null;
  })();

  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatEmoji, setNewCatEmoji] = useState("");
  const [newCatLabel, setNewCatLabel] = useState("");
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setNewCatOpen(false);
    setNewCatEmoji("");
    setNewCatLabel("");
    if (editing) {
      // Prefill from the transaction being edited.
      setType(editing.type);
      setAmount((editing.amountCents / 100).toFixed(2).replace(".", ","));
      setCategory(editing.category);
      setNote(editing.note ?? "");
      setDate(editing.date);
      setAccountId(editing.accountId);
      setEventId(editing.eventId ?? null);
    } else {
      setType("expense");
      setAmount("");
      setCategory(null);
      setNote("");
      setDate(todayIso());
      setAccountId(defaultAccountId);
      setEventId(defaultEventId ?? null);
    }
    const t = setTimeout(() => amountRef.current?.focus(), 250);
    return () => clearTimeout(t);
  }, [open, defaultAccountId, editing, defaultEventId]);

  // `customCategories` in deps so the list refreshes when one is created.
  const visibleCategories = useMemo(
    () => categoriesFor(type),
    [type, customCategories]
  );

  const createCat = () => {
    const created = onAddCategory({
      label: newCatLabel,
      emoji: newCatEmoji,
      type,
    });
    if (created) {
      setCategory(created.id);
      setNewCatOpen(false);
      setNewCatEmoji("");
      setNewCatLabel("");
    }
  };

  // Auto-clear category when switching types
  useEffect(() => {
    if (category && !visibleCategories.find((c) => c.id === category)) {
      setCategory(null);
    }
  }, [category, visibleCategories]);

  const cents = parseAmountToCents(amount);
  const valid =
    Number.isFinite(cents) &&
    cents > 0 &&
    !!category &&
    !!date &&
    !!accountId;

  const submit = () => {
    if (!valid || !category) return;
    const payload: TxPayload = {
      accountId,
      type,
      amountCents: cents,
      category,
      note: note.trim() || undefined,
      date,
      ...(events.length > 0 || eventId ? { eventId: editing ? eventId : eventId ?? undefined } : {}),
    };
    if (editing && onEdit) onEdit(editing.id, payload);
    else onAdd(payload);
    onClose();
  };

  return (
    <>
    <Sheet open={open} onClose={onClose}>
      {editing && (
        <div className="flex items-center justify-between gap-3 whitespace-nowrap px-1 pb-3">
          <h2 className="mr-auto text-base font-semibold tracking-tight">
            Editar
          </h2>
          {onEdit && transactions && editing.type === "income" && (
            <button
              type="button"
              onClick={() => {
                // Like the split sheet, it lives here and outlives this one.
                setReimbursing(editing);
                onClose();
              }}
              className="text-sm font-medium text-ink"
            >
              {editing.covers?.length ? "Reembolso ✓" : "Reembolso de"}
            </button>
          )}
          {onUnmerge && !!editing.mergedIds?.length && (
            <button
              type="button"
              onClick={() => {
                onUnmerge(editing.id);
                onClose();
              }}
              className="text-sm font-medium text-ink"
            >
              Separar
            </button>
          )}
          {onUndoSplit && splitRoot && (
            <button
              type="button"
              onClick={() => {
                onUndoSplit(splitRoot);
                onClose();
              }}
              className="text-sm font-medium text-ink"
            >
              Desfazer divisão
            </button>
          )}
          {onEdit && !editing.mergedIds?.length && !splitRoot && (
            <button
              type="button"
              onClick={() => {
                // The split sheet lives here, so it outlives this one closing.
                setSplitting(editing);
                onClose();
              }}
              className="text-sm font-medium text-ink"
            >
              Dividir
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(editing.id);
                onClose();
              }}
              className="text-sm font-medium text-danger"
            >
              Apagar
            </button>
          )}
        </div>
      )}
      {/* History: where it came from, edits, and what it's linked to. */}
      {editing && (() => {
        const all = transactions ?? [];
        const when = (ms: number | string) =>
          new Date(ms).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" });
        const lines: { key: string; text: string; amount?: string; undo?: () => void }[] = [];
        lines.push({
          key: "origin",
          text: editing.fromBank
            ? `Veio do banco a ${when(editing.createdAt)}`
            : (all.find((t) => t.id === editing.id)?.splitOf ?? editing.splitOf)
              ? `Criada ao dividir a ${when(editing.createdAt)}`
              : `Registada a ${when(editing.createdAt)}`,
        });
        if (editing.editedAt) lines.push({ key: "edit", text: `Editada na app a ${when(editing.editedAt)}` });
        else if (editing.edited) lines.push({ key: "edit", text: "Editada na app" });
        // Expense: reimbursements that paid part of it.
        if (editing.type === "expense")
          for (const t of all)
            for (const c of t.covers ?? [])
              if (c.txId === editing.id)
                lines.push({
                  key: `in-${t.id}-${c.person ?? ""}`,
                  text: `Reembolsada${c.person ? ` por ${c.person}` : ""} · ${t.note || "entrada"} · ${t.date.split("-").reverse().slice(0, 2).join("/")}`,
                  amount: formatCents(c.amountCents),
                  undo: onUnlinkCover ? () => onUnlinkCover(t.id, editing.id) : undefined,
                });
        // Income: the expenses it paid back.
        if (editing.type === "income")
          for (const c of editing.covers ?? []) {
            const e = all.find((t) => t.id === c.txId);
            lines.push({
              key: `out-${c.txId}`,
              text: `Pagou ${e ? e.note || categoryById(e.category)?.label : "uma despesa apagada"}${c.person ? ` (parte de ${c.person})` : ""}`,
              amount: formatCents(c.amountCents),
              undo: onUnlinkCover ? () => onUnlinkCover(editing.id, c.txId) : undefined,
            });
          }
        if (editing.debtors?.length)
          lines.push({
            key: "shared",
            text: `Paguei eu: ${editing.debtors.map((d) => d.name).join(", ")} devem-te ${formatCents(editing.debtors.reduce((s, d) => s + d.amountCents, 0))}`,
          });
        return (
          <div className="mb-3 rounded-2xl bg-canvas-soft/50 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">
              <History className="h-3.5 w-3.5" /> Histórico
            </p>
            <ul className="mt-1.5 space-y-1">
              {lines.map((l) => (
                <li key={l.key} className="flex items-baseline gap-2 px-2 text-sm">
                  <span className="min-w-0 flex-1 text-ink">{l.text}</span>
                  {l.amount && <span className="shrink-0 tabular-nums text-ink">{l.amount}</span>}
                  {l.undo && (
                    <button
                      type="button"
                      aria-label="Desfazer este reembolso"
                      onClick={l.undo}
                      className="flex h-6 w-6 shrink-0 items-center justify-center self-center rounded-full bg-card-bg text-muted shadow-sm"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })()}
      {/* Merge history: the movements joined into this one. */}
      {(() => {
        // Live version: taking one out while this is open updates the list.
        const lm = (editing && transactions?.find((t) => t.id === editing.id)) || editing;
        if (!lm?.mergedItems?.length) return null;
        const items = [
          { ...lm, amountCents: lm.mergedOwnCents ?? 0, mergedItems: undefined },
          ...lm.mergedItems,
        ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
        return (
          <div className="mb-3 rounded-2xl bg-canvas-soft/50 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">
              <Layers className="h-3.5 w-3.5" /> Junta de {items.length} · {formatCents(lm.amountCents)}
            </p>
            <ul className="mt-2 space-y-1">
              {items.map((t) => {
                const cat = categoryById(t.category);
                return (
                  <li key={t.id} className="flex items-center gap-2 rounded-xl px-2 py-1 text-sm">
                    <span className="shrink-0">{cat?.emoji ?? "❓"}</span>
                    <span className="min-w-0 flex-1 truncate text-ink">
                      {t.note || cat?.label || "Outras"}
                      <span className="text-muted"> · {t.date.split("-").reverse().slice(0, 2).join("/")}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-ink">
                      {t.type !== lm.type ? "-" : ""}
                      {formatCents(t.amountCents)}
                    </span>
                    {onUnmergeOne && t.id !== lm.id && (
                      <button
                        type="button"
                        aria-label="Tirar esta da junção"
                        onClick={() => {
                          onUnmergeOne(t.id);
                          // The total on the form follows, so "Guardar" doesn't save the old one.
                          const left = lm.amountCents - (t.type === lm.type ? t.amountCents : -t.amountCents);
                          setAmount((Math.max(0, left) / 100).toFixed(2).replace(".", ","));
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-card-bg text-muted shadow-sm"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="px-2 pt-1 text-[11px] text-muted">
              O ✕ tira essa da junção. &quot;Separar&quot;, em cima, volta a pô-las todas como estavam.
            </p>
          </div>
        );
      })()}
      {/* Split history: every part of the transaction this one belongs to. */}
      {editing && transactions && (() => {
        // The live version: linking parts while this is open must show at once.
        const live = transactions.find((t) => t.id === editing.id) ?? editing;
        const root = live.splitOf ?? live.id;
        const parts = transactions
          .filter((t) => t.id === root || t.splitOf === root)
          .sort((a, b) => (a.id === root ? -1 : b.id === root ? 1 : a.createdAt - b.createdAt));
        if (parts.length < 2) return null;
        const total = parts.reduce((s, t) => s + t.amountCents, 0);
        return (
          <div className="mb-3 rounded-2xl bg-canvas-soft/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                <Split className="h-3.5 w-3.5" /> Dividida em {parts.length} · {formatCents(total)} no banco
              </p>
              <span className="flex shrink-0 items-center gap-3">
                {onUnlinkSplit && (
                  <button
                    type="button"
                    onClick={() => onUnlinkSplit(root)}
                    className="text-xs font-medium text-muted underline"
                  >
                    Desligar
                  </button>
                )}
              </span>
            </div>
            <ul className="mt-2 space-y-1">
              {parts.map((t) => {
                const cat = categoryById(t.category);
                return (
                  <li
                    key={t.id}
                    className={`flex items-center gap-2 rounded-xl px-2 py-1 text-sm ${t.id === editing.id ? "bg-card-bg font-semibold" : ""}`}
                  >
                    <span className="shrink-0">{cat?.emoji ?? "❓"}</span>
                    <span className="min-w-0 flex-1 truncate text-ink">
                      {cat?.label ?? "Outras"}
                      {t.note ? <span className="font-normal text-muted"> · {t.note}</span> : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-ink">{formatCents(t.amountCents)}</span>
                    {onUndoSplitPart && t.id !== root && (
                      <button
                        type="button"
                        aria-label="Devolver esta parte à transação original"
                        onClick={() => {
                          onUndoSplitPart(t.id);
                          // This part is gone: nothing left to edit here.
                          if (t.id === editing.id) onClose();
                          // Editing the original: its amount grows by the part.
                          else if (editing.id === root) {
                            const r = parts.find((x) => x.id === root);
                            if (r) setAmount(((r.amountCents + t.amountCents) / 100).toFixed(2).replace(".", ","));
                          }
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-card-bg text-muted shadow-sm"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {onUndoSplit && (
              <p className="px-2 pt-1 text-[11px] text-muted">
                O ✕ devolve essa parte à original. &quot;Desfazer divisão&quot;, em cima, junta todas numa só de{" "}
                {formatCents(total)}.
              </p>
            )}
          </div>
        );
      })()}
      {/* Type toggle */}
      <div className="flex rounded-full bg-canvas-soft/40 p-1">
        {(["expense", "income"] as TxType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
              type === t
                ? t === "expense"
                  ? "bg-danger text-white shadow-sm"
                  : "bg-success text-white shadow-sm"
                : "text-muted"
            }`}
          >
            {t === "expense" ? "Saída" : "Entrada"}
          </button>
        ))}
      </div>

      <form
        className="space-y-4 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {/* Amount */}
        <div className="flex items-baseline justify-center gap-2 px-2">
          <span className="text-3xl font-semibold text-muted-soft">€</span>
          <input
            ref={amountRef}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) =>
              setAmount(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10))
            }
            placeholder="0,00"
            // Grows with the number (1000,00 used to be cut off) and shrinks
            // the font for long amounts so it always fits.
            style={{ width: `${Math.max(4, (amount || "0,00").length) + 0.6}ch` }}
            className={`min-w-0 max-w-[80%] bg-transparent text-center font-semibold tracking-tight tabular-nums text-ink outline-none placeholder:text-muted-soft/50 ${
              amount.length > 8 ? "text-4xl" : "text-5xl"
            }`}
          />
        </div>

        {/* Account picker - only when there are multiple accounts */}
        {accounts.length > 1 && (
          <div className="-mx-5 overflow-x-auto px-5">
            <div className="flex gap-2 pb-1">
              {accounts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAccountId(a.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    accountId === a.id
                      ? "bg-elevated text-white"
                      : "bg-canvas-soft/40 text-ink"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: a.color }}
                    aria-hidden
                  />
                  <span>
                    {a.emoji ? `${a.emoji} ` : ""}
                    {a.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Categories */}
        <div className="-mx-5 overflow-x-auto px-5">
          <div className="flex gap-2 pb-1">
            {visibleCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition ${
                  category === c.id
                    ? "bg-elevated text-white"
                    : "bg-canvas-soft/40 text-ink"
                }`}
              >
                <span>{c.emoji}</span>
                <span>{c.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setNewCatOpen((v) => !v)}
              aria-expanded={newCatOpen}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border border-dashed px-3 py-2 text-sm font-medium transition ${
                newCatOpen
                  ? "border-accent text-accent"
                  : "border-muted-soft/50 text-muted"
              }`}
            >
              <Plus className="h-4 w-4" />
              Nova
            </button>
          </div>
        </div>

        {/* Inline new-category form */}
        {newCatOpen && (
          <div className="flex items-center gap-2 rounded-2xl bg-canvas-soft/40 p-2">
            <input
              type="text"
              value={newCatEmoji}
              onChange={(e) => setNewCatEmoji(singleEmoji(e.target.value))}
              placeholder="🙂"
              aria-label="Emoji da categoria"
              className="w-12 rounded-xl bg-canvas px-2 py-2 text-center text-lg outline-none ring-2 ring-transparent focus:ring-accent"
            />
            <input
              type="text"
              value={newCatLabel}
              onChange={(e) => setNewCatLabel(e.target.value.slice(0, 24))}
              placeholder={`Nome (${type === "expense" ? "saída" : "entrada"})`}
              aria-label="Nome da categoria"
              autoCapitalize="words"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  createCat();
                }
              }}
              className="min-w-0 flex-1 rounded-xl bg-canvas px-3 py-2 text-sm text-ink outline-none ring-2 ring-transparent focus:ring-accent"
            />
            <button
              type="button"
              onClick={createCat}
              disabled={!newCatLabel.trim() || !newCatEmoji.trim()}
              className="shrink-0 rounded-xl bg-elevated px-3 py-2 text-sm font-medium text-on-elevated transition active:scale-95 disabled:opacity-40"
            >
              Criar
            </button>
          </div>
        )}

        {/* Date + note. The note gets the full width: imported ones are long
            ("MB WAY · Luis Pedro Lopes Pereira · gasóleo") and were cut off. */}
        <label className="block">
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">
            Data
          </span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block h-11 w-full min-w-0 appearance-none rounded-2xl bg-canvas-soft/40 px-3 text-left text-sm text-ink outline-none ring-2 ring-transparent transition focus:bg-card-bg focus:ring-accent"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">
            Nota
          </span>
          <textarea
            value={note}
            rows={note.length > 40 ? 2 : 1}
            onChange={(e) => setNote(e.target.value.replace(/\n/g, " ").slice(0, 140))}
            placeholder="Opcional"
            className="mt-1 block w-full resize-none rounded-2xl bg-canvas-soft/40 px-3 py-2.5 text-sm leading-snug text-ink outline-none ring-2 ring-transparent transition focus:bg-card-bg focus:ring-accent"
          />
        </label>

        {events.length > 0 && (
          <div>
            <span className="px-1 text-xs font-medium uppercase tracking-wide text-muted">
              Evento
            </span>
            <div className="-mx-5 mt-1.5 overflow-x-auto px-5">
              <div className="flex gap-2 pb-1">
                {[{ id: null, label: "Nenhum" } as const, ...events.map((e) => ({ id: e.id, label: `${e.emoji ? `${e.emoji} ` : ""}${e.name}` }))].map(
                  (opt) => (
                    <button
                      key={opt.id ?? "none"}
                      type="button"
                      onClick={() => setEventId(opt.id)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                        eventId === opt.id ? "bg-elevated text-white" : "bg-canvas-soft/40 text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink transition active:scale-[0.98]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="flex-1 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white transition active:scale-[0.98] disabled:opacity-40"
          >
            Guardar
          </button>
        </div>
      </form>
    </Sheet>
    {onEdit && transactions && (
      <ReimburseSheet
        open={!!reimbursing}
        onClose={() => setReimbursing(null)}
        income={reimbursing}
        transactions={transactions}
        onSave={(covers) => {
          if (!reimbursing) return;
          const { accountId, type, amountCents, note, date } = reimbursing;
          onEdit(reimbursing.id, {
            accountId,
            type,
            amountCents,
            note,
            date,
            // A reimbursement isn't income: file it as such.
            category: covers.length ? "refund" : reimbursing.category,
            covers: covers.length ? covers : null,
          });
        }}
      />
    )}
    {onEdit && (
      <SplitTransactionSheet
        open={!!splitting}
        onClose={() => setSplitting(null)}
        tx={splitting}
        onEdit={onEdit}
        onAdd={onAdd}
      />
    )}
    </>
  );
}
