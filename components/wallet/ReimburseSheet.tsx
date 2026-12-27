"use client";

import { useMemo, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { categoryById } from "@/lib/wallet/categories";
import { formatCents, parseAmountToCents } from "@/lib/wallet/format";
import { coveredById } from "@/lib/wallet/share";
import { debtStatus, personKey, samePerson } from "@/lib/wallet/debts";
import type { Cover, Transaction } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;
const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-PT", { day: "numeric", month: "short" });
};
const toText = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/**
 * Says which expenses an income pays back: pick the dinner and the tickets,
 * say how many people were there (you included) and each one is filled with
 * everybody else's share. Amounts can be edited one by one.
 */
export function ReimburseSheet({
  open,
  onClose,
  income,
  transactions,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  income: Transaction | null;
  transactions: Transaction[];
  onSave: (covers: Cover[]) => void;
}) {
  const [people, setPeople] = useState(3);
  // How many of the others paid with this transfer (usually one friend).
  const [payers, setPayers] = useState(1);
  // Selected expense id → amount text.
  const [picked, setPicked] = useState<Map<string, string>>(new Map());
  // The counters apply to one expense at a time: the last one ticked (or
  // whose amount was tapped). Each keeps its own split.
  const [active, setActive] = useState<string | null>(null);
  const [splits, setSplits] = useState<Map<string, { n: number; k: number }>>(new Map());
  // "Paguei eu" expenses: whose money this is, by expense id.
  const [persons, setPersons] = useState<Map<string, string>>(new Map());
  const [showAll, setShowAll] = useState(false);

  const key = open && income ? income.id : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    setShowAll(false);
    if (income) {
      setPicked(new Map((income.covers ?? []).map((c) => [c.txId, toText(c.amountCents)])));
      setPeople(3);
      setPayers(1);
      setActive(null);
      setSplits(new Map());
      setPersons(new Map((income.covers ?? []).filter((c) => c.person).map((c) => [c.txId, c.person!])));
    }
  }

  // Expenses in the 45 days before (and a few after) the money came in,
  // newest first; already-picked ones always show.
  const candidates = useMemo(() => {
    if (!income) return [];
    const at = new Date(income.date).getTime();
    return transactions
      .filter((t) => t.type === "expense")
      .filter((t) => {
        const d = new Date(t.date).getTime();
        return picked.has(t.id) || showAll || (d <= at + 3 * DAY && d >= at - 45 * DAY);
      })
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.createdAt - a.createdAt))
      // "Paguei eu" expenses someone still owes come first.
      .sort((a, b) => Number(!!b.debtors?.length) - Number(!!a.debtors?.length))
      .slice(0, showAll ? 200 : 60);
  }, [income, transactions, picked, showAll]);

  const others = useMemo(() => transactions.filter((t) => t.id !== income?.id), [transactions, income]);
  // What other reimbursements already cover of each expense.
  const elsewhere = useMemo(
    () => coveredById(transactions.filter((t) => t.id !== income?.id)),
    [transactions, income]
  );

  if (!income) return null;

  // Each person's part, rounded up to the cent (33,76 € for 3 → 11,26 €),
  // times how many paid with this money.
  const partOf = (t: Transaction, n: number, k: number) => {
    const free = Math.max(0, t.amountCents - (elsewhere.get(t.id) ?? 0));
    return Math.min(free, Math.ceil(t.amountCents / n) * k);
  };
  // Who owes on a "Paguei eu" expense, not counting this income's own links.
  const owingOf = (t: Transaction) => (t.debtors?.length ? debtStatus(t, others) : []);
  const pickPerson = (t: Transaction, name: string) => {
    const d = owingOf(t).find((x) => x.name === name);
    setPersons((m) => new Map(m).set(t.id, name));
    if (d) setPicked((m) => new Map(m).set(t.id, toText(Math.max(0, d.amountCents - d.paidCents) || d.amountCents)));
  };
  const toggle = (t: Transaction) => {
    if (picked.has(t.id)) {
      setPicked((m) => {
        const n = new Map(m);
        n.delete(t.id);
        return n;
      });
      if (active === t.id) setActive(null);
      return;
    }
    // A "Paguei eu" expense: the money is someone's part. Guess who from the
    // movement's note, else the first one still owing.
    const owing = owingOf(t);
    if (owing.length) {
      const note = personKey((income?.note ?? "").replace(/^\s*mb ?way\s*[·:\-–]?\s*/i, ""));
      const who =
        owing.find((d) => samePerson(d.name, note) || (note && note.includes(personKey(d.name)))) ??
        owing.find((d) => !d.paid) ??
        owing[0];
      setPersons((m) => new Map(m).set(t.id, who.name));
      setPicked((m) => new Map(m).set(t.id, toText(Math.max(0, who.amountCents - who.paidCents) || who.amountCents)));
      setActive(t.id);
      return;
    }
    // A newly ticked expense takes the counters as they are and becomes the one they edit.
    setPicked((m) => new Map(m).set(t.id, toText(partOf(t, people, payers))));
    setSplits((m) => new Map(m).set(t.id, { n: people, k: payers }));
    setActive(t.id);
  };
  // Makes an already-ticked expense the one the counters edit, showing its split.
  const focus = (id: string) => {
    setActive(id);
    const sp = splits.get(id);
    if (sp) {
      setPeople(sp.n);
      setPayers(sp.k);
    }
  };
  // Re-split only the active expense; the others keep what they had.
  const refill = (n: number, k: number) => {
    const t = active ? transactions.find((x) => x.id === active) : undefined;
    if (!t || !picked.has(t.id)) return;
    setPicked((m) => new Map(m).set(t.id, toText(partOf(t, n, k))));
    setSplits((m) => new Map(m).set(t.id, { n, k }));
  };
  const setPeopleAndRefill = (n: number) => {
    const p = Math.min(20, Math.max(2, n));
    const k = Math.min(payers, p - 1);
    setPeople(p);
    setPayers(k);
    refill(p, k);
  };
  const setPayersAndRefill = (k: number) => {
    const q = Math.min(people - 1, Math.max(1, k));
    setPayers(q);
    refill(people, q);
  };
  const activeTx = active && picked.has(active) ? transactions.find((x) => x.id === active) : undefined;

  const covers: Cover[] = [...picked.entries()]
    .map(([txId, v]) => ({
      txId,
      amountCents: parseAmountToCents(v),
      ...(persons.get(txId) ? { person: persons.get(txId) } : {}),
    }))
    .filter((c) => Number.isFinite(c.amountCents) && c.amountCents > 0);
  const total = covers.reduce((s, c) => s + c.amountCents, 0);
  const over = total > income.amountCents;
  const left = income.amountCents - total;

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 text-lg font-semibold tracking-tight">Reembolso de despesas</h2>
      <p className="px-1 pt-1 text-sm text-muted">
        Recebeste {formatCents(income.amountCents)}
        {(income.covers?.length ?? 0) > 0
          ? `, dos quais ${formatCents(income.covers!.reduce((s, c) => s + c.amountCents, 0))} já estão associados.`
          : "."}{" "}
        Escolhe as despesas que este dinheiro paga: nas categorias passa a contar só a tua parte.
      </p>

      {/* The counters split ordinary expenses; a "Paguei eu" one already knows who owes what. */}
      {!activeTx?.debtors?.length && (
        <>
      <p className="mt-3 px-1 text-xs text-muted">
        {activeTx
          ? `A dividir: ${activeTx.note || categoryById(activeTx.category)?.label || "despesa"}`
          : "Marca uma despesa e diz como foi dividida. Cada despesa tem a sua divisão."}
      </p>
      <div className="mt-1.5 space-y-1.5">
      <div className="flex items-center justify-between rounded-2xl bg-canvas-soft/50 px-4 py-2.5">
        <span className="text-sm text-ink">Quantas pessoas eram, contigo</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Menos"
            onClick={() => setPeopleAndRefill(people - 1)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card-bg text-ink shadow-sm"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-6 text-center text-base font-semibold tabular-nums">{people}</span>
          <button
            type="button"
            aria-label="Mais"
            onClick={() => setPeopleAndRefill(people + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card-bg text-ink shadow-sm"
          >
            <Plus className="h-4 w-4" />
          </button>
        </span>
      </div>
      <div className="flex items-center justify-between rounded-2xl bg-canvas-soft/50 px-4 py-2.5">
        <span className="text-sm text-ink">Quantos te pagaram aqui</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Menos"
            onClick={() => setPayersAndRefill(payers - 1)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card-bg text-ink shadow-sm"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-6 text-center text-base font-semibold tabular-nums">{payers}</span>
          <button
            type="button"
            aria-label="Mais"
            onClick={() => setPayersAndRefill(payers + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card-bg text-ink shadow-sm"
          >
            <Plus className="h-4 w-4" />
          </button>
        </span>
      </div>
      </div>

        </>
      )}

      <ul className="mt-2 divide-y divide-card-border">
        {candidates.map((t) => {
          const on = picked.has(t.id);
          const cat = categoryById(t.category);
          return (
            <li
              key={t.id}
              className={cn("-mx-2 rounded-2xl px-2 py-2.5", on && active === t.id && "bg-canvas-soft/60")}
            >
              <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggle(t)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                    on ? "border-elevated bg-elevated text-white" : "border-card-border"
                  )}
                >
                  {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {cat?.emoji ? `${cat.emoji} ` : ""}
                    {t.note || cat?.label || "Despesa"}
                  </span>
                  <span className="block text-xs text-muted">
                    {shortDate(t.date)} · {formatCents(t.amountCents)}
                    {elsewhere.get(t.id) ? ` · já reembolsado ${formatCents(elsewhere.get(t.id)!)}` : ""}
                    {t.debtors?.length ? " · paguei eu" : ""}
                  </span>
                </span>
              </button>
              {on && (
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Parte reembolsada"
                  value={picked.get(t.id) ?? ""}
                  onFocus={() => focus(t.id)}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10);
                    setPicked((m) => new Map(m).set(t.id, v));
                  }}
                  className="w-20 shrink-0 rounded-xl bg-canvas-soft/50 px-2 py-1.5 text-right text-sm tabular-nums text-ink outline-none ring-2 ring-transparent focus:ring-accent"
                />
                {splits.get(t.id) && (
                  <button type="button" onClick={() => focus(t.id)} className="text-[11px] text-muted">
                    {splits.get(t.id)!.k > 1 ? `${splits.get(t.id)!.k}/` : "1/"}
                    {splits.get(t.id)!.n}
                  </button>
                )}
                </span>
              )}
              </div>
              {on && t.debtors?.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5 pl-9">
                  <span className="w-full text-[11px] text-muted">De quem é este dinheiro?</span>
                  {owingOf(t).map((d) => (
                    <button
                      key={d.name}
                      type="button"
                      onClick={() => pickPerson(t, d.name)}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-medium",
                        persons.get(t.id) === d.name ? "bg-elevated text-white" : "bg-canvas-soft/60 text-ink",
                        d.paid && persons.get(t.id) !== d.name && "opacity-50"
                      )}
                    >
                      {d.name} · {d.paid ? "já pagou" : formatCents(d.amountCents - d.paidCents)}
                    </button>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!showAll && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-1 w-full py-2 text-sm font-medium text-muted">
          Ver despesas mais antigas
        </button>
      )}

      <div className={cn("mt-3 rounded-2xl px-4 py-3 text-sm", over ? "bg-danger/10 text-danger" : "bg-canvas-soft/50 text-ink")}>
        {over
          ? (
            <>
              As partes somam {formatCents(total)}, mais do que recebeste.
              {activeTx && parseAmountToCents(picked.get(activeTx.id) ?? "") > total - income.amountCents && (
                <button
                  type="button"
                  onClick={() => {
                    const cur = parseAmountToCents(picked.get(activeTx.id) ?? "");
                    setPicked((m) => new Map(m).set(activeTx.id, toText(cur - (total - income.amountCents))));
                  }}
                  className="mt-2 block w-full rounded-full bg-card-bg px-3 py-2 text-sm font-medium text-ink"
                >
                  Pôr {formatCents(parseAmountToCents(picked.get(activeTx.id) ?? "") - (total - income.amountCents))} em{" "}
                  {activeTx.note || "esta despesa"} (o que sobra)
                </button>
              )}
            </>
          )
          : covers.length === 0
            ? "Nenhuma despesa escolhida."
            : left > 0
              ? `Cobre ${formatCents(total)}. Os outros ${formatCents(left)} contam como entrada.`
              : `Cobre os ${formatCents(total)} todos.`}
      </div>

      <div className="flex gap-2 pt-3">
        {(income.covers?.length ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => {
              onSave([]);
              onClose();
            }}
            className="rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-danger"
          >
            Desligar
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={over || covers.length === 0}
          onClick={() => {
            onSave(covers);
            onClose();
          }}
          className="flex-1 rounded-full bg-elevated px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
        >
          Guardar
        </button>
      </div>
    </Sheet>
  );
}
