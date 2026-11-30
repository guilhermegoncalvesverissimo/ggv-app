"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { DateTimeInput, DeleteRow, Field, SheetActions, inputCls } from "@/components/viagens/fields";
import { singleEmoji } from "@/lib/emoji";
import { ACCOUNT_COLORS } from "@/lib/wallet/colors";
import { parseAmountToCents } from "@/lib/wallet/format";
import { CYCLE_NAME, type Cycle, type Subscription, type SubscriptionInput } from "@/lib/subscriptions/types";
import type { Account } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

/** Add/edit a subscription. Pass `sub` for edit mode. */
export function SubscriptionSheet({
  open,
  onClose,
  sub,
  accounts,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  sub?: Subscription | null;
  accounts: Account[];
  onSubmit: (v: SubscriptionInput) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [amount, setAmount] = useState("");
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [nextDate, setNextDate] = useState("");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [color, setColor] = useState<string>(ACCOUNT_COLORS[4]);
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
      setNextDate(sub?.nextDate ?? "");
      setAccountId(sub?.accountId ?? null);
      setNotes(sub?.notes ?? "");
      setColor(sub?.color ?? ACCOUNT_COLORS[4]);
    }
  }

  const cents = parseAmountToCents(amount);
  const valid = !!name.trim() && Number.isFinite(cents) && cents > 0;

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 pb-1 text-lg font-semibold tracking-tight">{sub ? "Editar subscrição" : "Nova subscrição"}</h2>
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
            nextDate: nextDate || undefined,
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
              placeholder="🎬"
              className="mt-1 block h-12 w-14 rounded-2xl bg-canvas-soft/40 px-0 py-0 text-center text-xl leading-none outline-none ring-2 ring-transparent transition focus:bg-card-bg focus:ring-accent"
            />
          </Field>
          <Field label="Nome">
            <input
              type="text"
              autoCapitalize="words"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Netflix"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Field label="Valor (€)">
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
            <span className="block text-xs font-medium uppercase tracking-wide text-muted">Cobrança</span>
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

        <Field label="Próxima cobrança">
          <DateTimeInput type="date" value={nextDate} onChange={setNextDate} hint="Opcional" />
        </Field>

        {accounts.length > 0 && (
          <div>
            <span className="block text-xs font-medium uppercase tracking-wide text-muted">Pago com</span>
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
            placeholder="Plano, conta partilhada, quando cancelar… (opcional)"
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
            label="Remover subscrição"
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
