"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { DeleteRow, Field, SheetActions, inputCls } from "@/components/viagens/fields";
import { singleEmoji } from "@/lib/emoji";
import { ACCOUNT_COLORS } from "@/lib/wallet/colors";
import { parseAmountToCents } from "@/lib/wallet/format";
import { CYCLE_NAME, type Cycle, type IncomeSource, type IncomeInput } from "@/lib/income/types";
import type { Account } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

/** Add/edit an income source. Pass `sub` for edit mode. */
export function IncomeSheet({
  open,
  onClose,
  sub,
  accounts,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  sub?: IncomeSource | null;
  accounts: Account[];
  onSubmit: (v: IncomeInput) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [amount, setAmount] = useState("");
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [payDay, setPayDay] = useState("");
  const [match, setMatch] = useState("");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [color, setColor] = useState<string>(ACCOUNT_COLORS[2]);
  const [confirm, setConfirm] = useState(false);

  const key = open ? (sub?.id ?? "new") : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    setConfirm(false);
    if (open) {
      setName(sub?.name ?? "");
      setEmoji(sub?.emoji ?? "");
      setAmount(sub ? (sub.amountCents / 100).toFixed(2).replace(".", ",") : "");
      setCycle(sub?.cycle ?? "monthly");
      setPayDay(sub?.payDay ? String(sub.payDay) : "");
      setMatch(sub?.match ?? "");
      setAccountId(sub?.accountId ?? null);
      setNotes(sub?.notes ?? "");
      setColor(sub?.color ?? ACCOUNT_COLORS[2]);
    }
  }

  const cents = parseAmountToCents(amount);
  const day = Number(payDay) || 0;
  const valid = !!name.trim() && Number.isFinite(cents) && cents > 0;

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 pb-1 text-lg font-semibold tracking-tight">{sub ? "Editar rendimento" : "Novo rendimento"}</h2>
      <form
        className="space-y-3 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSubmit({
            name: name.trim(),
            emoji: emoji || undefined,
            color,
            amountCents: cents,
            cycle,
            payDay: cycle === "monthly" && day ? day : undefined,
            match: match.trim() || undefined,
            accountId: accountId ?? undefined,
            notes: notes.trim() || undefined,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Field label="Emoji">
            <input
              type="text"
              value={emoji}
              onChange={(e) => setEmoji(singleEmoji(e.target.value))}
              placeholder="💼"
              className="mt-1 block h-12 w-14 rounded-2xl bg-canvas-soft/40 px-0 py-0 text-center text-xl leading-none outline-none ring-2 ring-transparent transition focus:bg-card-bg focus:ring-accent"
            />
          </Field>
          <Field label="Nome">
            <input
              type="text"
              autoCapitalize="words"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Salário AV Group"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Field label="Valor líquido (€)">
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10))}
              placeholder="0,00"
              className={inputCls}
            />
          </Field>
          <div>
            <span className="block text-xs font-medium uppercase tracking-wide text-muted">Recebo</span>
            <div className="mt-1 flex h-12 rounded-2xl bg-canvas-soft/40 p-1">
              {(["monthly", "yearly", "weekly"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={cn("rounded-xl px-2.5 text-xs font-medium", cycle === c ? "bg-elevated text-white" : "text-muted")}
                >
                  {CYCLE_NAME[c]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={cn("grid gap-2", cycle === "monthly" ? "grid-cols-[4.5rem_1fr]" : "grid-cols-1")}>
          {cycle === "monthly" && (
            <Field label="Dia">
              <input
                type="text"
                inputMode="numeric"
                value={payDay}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                  setPayDay(v && Number(v) > 31 ? "31" : v);
                }}
                placeholder="25"
                className={`${inputCls} text-center`}
              />
            </Field>
          )}
          <Field label="Texto no extrato">
            <input
              type="text"
              value={match}
              onChange={(e) => setMatch(e.target.value)}
              placeholder="Opcional. Ex.: AV GROUP"
              className={inputCls}
            />
          </Field>
        </div>
        <p className="-mt-1 px-1 text-xs text-muted">
          Com o texto que aparece no movimento do banco, a app mostra se já recebeste este mês.
        </p>

        {accounts.length > 0 && (
          <div>
            <span className="block text-xs font-medium uppercase tracking-wide text-muted">Recebe em</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[{ id: null as string | null, name: "Não indicar" }, ...accounts].map((a) => (
                <button
                  key={a.id ?? "none"}
                  type="button"
                  onClick={() => setAccountId(a.id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm font-medium",
                    accountId === a.id ? "bg-elevated text-white" : "bg-canvas-soft/40 text-ink"
                  )}
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <Field label="Notas">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Bruto, subsídios, contrato… (opcional)"
            className={`${inputCls} resize-none text-sm`}
          />
        </Field>

        <div>
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">Cor</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {ACCOUNT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Cor ${c}`}
                className={`relative h-8 w-8 rounded-full transition active:scale-95 ${color === c ? "ring-2 ring-ink ring-offset-2" : ""}`}
                style={{ background: c, boxShadow: "inset 0 0 0 1px rgba(127,127,127,0.4)" }}
              >
                {color === c && <Check className="absolute inset-0 m-auto h-4 w-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        <SheetActions onCancel={onClose} submitLabel={sub ? "Guardar" : "Adicionar"} disabled={!valid} />
        {sub && onDelete && (
          <DeleteRow
            label="Remover rendimento"
            confirming={confirm}
            setConfirming={setConfirm}
            onConfirm={() => {
              onDelete();
              onClose();
            }}
          />
        )}
      </form>
    </Sheet>
  );
}
