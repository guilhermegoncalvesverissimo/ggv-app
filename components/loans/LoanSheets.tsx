"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { DateTimeInput, DeleteRow, Field, SheetActions, inputCls } from "@/components/viagens/fields";
import { type CollateralEvent, type Loan, type LoanInput, parseDecimal, todayIso } from "@/lib/loans/types";
import { cn } from "@/lib/utils";

const num = (v: string) => v.replace(/[^0-9.,]/g, "").slice(0, 16);
const show = (n: number | undefined) => (n == null ? "" : String(n).replace(".", ","));

function NumField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(num(e.target.value))}
        placeholder={placeholder}
        className={inputCls}
      />
    </Field>
  );
}

/** Create or edit a loan. On create it also takes the first collateral deposit. */
export function LoanSheet({
  open,
  onClose,
  loan,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  loan?: Loan | null;
  onSubmit: (v: LoanInput) => void;
  onDelete?: () => void;
}) {
  const [f, setF] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState(false);
  const key = open ? (loan?.id ?? "new") : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    setConfirm(false);
    if (open)
      setF({
        name: loan?.name ?? "Empréstimo BTC",
        platform: loan?.platform ?? "",
        borrowedAsset: loan?.borrowedAsset ?? "USDC",
        collateralAsset: loan?.collateralAsset ?? "BTC",
        principal: show(loan?.principal),
        principalEur: show(loan?.principalEur),
        startDate: loan?.startDate ?? "",
        debt: show(loan?.debt),
        debtDate: loan?.debtDate ?? todayIso(),
        apr: loan?.apr != null ? show(+(loan.apr * 100).toFixed(2)) : "",
        marginLtv: show(loan?.marginLtv ?? 70),
        liquidationLtv: show(loan?.liquidationLtv ?? 80),
        notes: loan?.notes ?? "",
        firstAmount: "",
        firstEur: "",
      });
  }
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const principal = parseDecimal(f.principal ?? "");
  const debt = parseDecimal(f.debt ?? "");
  const valid = !!f.name?.trim() && principal > 0 && debt >= 0 && !!f.startDate && !!f.debtDate;

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 pb-1 text-lg font-semibold tracking-tight">{loan ? "Editar empréstimo" : "Novo empréstimo"}</h2>
      <form
        className="space-y-3 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const opt = (s: string) => {
            const n = parseDecimal(s);
            return s.trim() && Number.isFinite(n) ? n : undefined;
          };
          const events: CollateralEvent[] = loan?.events ?? [];
          const firstAmount = opt(f.firstAmount);
          onSubmit({
            name: f.name.trim(),
            platform: f.platform.trim() || undefined,
            borrowedAsset: f.borrowedAsset.trim().toUpperCase() || "USDC",
            collateralAsset: f.collateralAsset.trim().toUpperCase() || "BTC",
            principal,
            principalEur: opt(f.principalEur),
            startDate: f.startDate,
            debt: Number.isFinite(debt) ? debt : principal,
            debtDate: f.debtDate,
            apr: opt(f.apr) != null ? opt(f.apr)! / 100 : undefined,
            marginLtv: opt(f.marginLtv) ?? 70,
            liquidationLtv: opt(f.liquidationLtv) ?? 80,
            notes: f.notes.trim() || undefined,
            events:
              !loan && firstAmount
                ? [{ id: crypto.randomUUID(), date: f.startDate, kind: "deposit", amount: firstAmount, eur: opt(f.firstEur) }]
                : events,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <Field label="Nome">
            <input type="text" value={f.name ?? ""} onChange={(e) => set("name")(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Plataforma">
            <input
              type="text"
              value={f.platform ?? ""}
              onChange={(e) => set("platform")(e.target.value)}
              placeholder="Opcional"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <NumField label="Valor recebido" value={f.principal ?? ""} onChange={set("principal")} placeholder="823,07" />
          <Field label="Moeda">
            <input
              type="text"
              value={f.borrowedAsset ?? ""}
              onChange={(e) => set("borrowedAsset")(e.target.value)}
              className={`${inputCls} uppercase`}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Em € na altura" value={f.principalEur ?? ""} onChange={set("principalEur")} placeholder="793,77" />
          <Field label="Data">
            <DateTimeInput type="date" value={f.startDate ?? ""} onChange={set("startDate")} hint="Início" />
          </Field>
        </div>

        {!loan && (
          <div className="grid grid-cols-[1fr_1fr_5rem] gap-2">
            <NumField label="Garantia" value={f.firstAmount ?? ""} onChange={set("firstAmount")} placeholder="0,0169" />
            <NumField label="Em €" value={f.firstEur ?? ""} onChange={set("firstEur")} placeholder="1587,55" />
            <Field label="Ativo">
              <input
                type="text"
                value={f.collateralAsset ?? ""}
                onChange={(e) => set("collateralAsset")(e.target.value)}
                className={`${inputCls} uppercase`}
              />
            </Field>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <NumField label="Dívida atual" value={f.debt ?? ""} onChange={set("debt")} placeholder="1083,43" />
          <Field label="Lida a">
            <DateTimeInput type="date" value={f.debtDate ?? ""} onChange={set("debtDate")} hint="Hoje" />
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <NumField label="Juro/ano %" value={f.apr ?? ""} onChange={set("apr")} placeholder="Auto" />
          <NumField label="Margin call %" value={f.marginLtv ?? ""} onChange={set("marginLtv")} />
          <NumField label="Liquidação %" value={f.liquidationLtv ?? ""} onChange={set("liquidationLtv")} />
        </div>
        <p className="-mt-1 px-1 text-xs text-muted">
          Sem juro indicado, a app calcula-o pelo que a dívida cresceu desde o início. Confirma os limites de LTV nas
          condições da plataforma.
        </p>

        <Field label="Notas">
          <textarea
            value={f.notes ?? ""}
            onChange={(e) => set("notes")(e.target.value)}
            rows={2}
            placeholder="Opcional"
            className={`${inputCls} resize-none text-sm`}
          />
        </Field>

        <SheetActions onCancel={onClose} submitLabel={loan ? "Guardar" : "Adicionar"} disabled={!valid} />
        {loan && onDelete && (
          <DeleteRow
            label="Remover empréstimo"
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

/** Add (or edit) a collateral movement. */
export function CollateralSheet({
  open,
  onClose,
  asset,
  event,
  priceEur,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  asset: string;
  event?: CollateralEvent | null;
  priceEur: number | null;
  onSubmit: (e: CollateralEvent) => void;
  onDelete?: () => void;
}) {
  const [kind, setKind] = useState<CollateralEvent["kind"]>("deposit");
  const [date, setDate] = useState("");
  const [amount, setAmount] = useState("");
  const [eur, setEur] = useState("");
  const [confirm, setConfirm] = useState(false);
  const key = open ? (event?.id ?? "new") : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    setConfirm(false);
    if (open) {
      setKind(event?.kind ?? "deposit");
      setDate(event?.date ?? todayIso());
      setAmount(show(event?.amount));
      setEur(show(event?.eur));
    }
  }
  const a = parseDecimal(amount);
  const valid = a > 0 && !!date;
  // Today's price fills the € value if left empty.
  const autoEur = !eur.trim() && priceEur && a > 0 && date === todayIso() ? +(a * priceEur).toFixed(2) : undefined;

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 pb-1 text-lg font-semibold tracking-tight">{event ? "Editar garantia" : "Movimento de garantia"}</h2>
      <form
        className="space-y-3 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const v = parseDecimal(eur);
          onSubmit({
            id: event?.id ?? crypto.randomUUID(),
            date,
            kind,
            amount: a,
            eur: eur.trim() && Number.isFinite(v) ? v : autoEur,
          });
          onClose();
        }}
      >
        <div className="flex h-12 rounded-2xl bg-canvas-soft/40 p-1">
          {(["deposit", "withdraw"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn("flex-1 rounded-xl text-sm font-medium", kind === k ? "bg-elevated text-white" : "text-muted")}
            >
              {k === "deposit" ? "Depósito" : "Levantamento"}
            </button>
          ))}
        </div>
        <Field label="Data">
          <DateTimeInput type="date" value={date} onChange={setDate} hint="Data" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <NumField label={`Quantidade (${asset})`} value={amount} onChange={setAmount} placeholder="0,0068" />
          <NumField
            label="Valor em €"
            value={eur}
            onChange={setEur}
            placeholder={autoEur ? String(autoEur).replace(".", ",") : "287,74"}
          />
        </div>
        <SheetActions onCancel={onClose} submitLabel={event ? "Guardar" : "Adicionar"} disabled={!valid} />
        {event && onDelete && (
          <DeleteRow
            label="Remover movimento"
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

/** Quick update of the debt shown in the platform. */
export function DebtSheet({
  open,
  onClose,
  loan,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  loan: Loan;
  onSubmit: (debt: number, date: string) => void;
}) {
  const [v, setV] = useState("");
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setV("");
  }
  const n = parseDecimal(v);
  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 pb-1 text-lg font-semibold tracking-tight">Atualizar dívida</h2>
      <form
        className="space-y-3 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!(n >= 0)) return;
          onSubmit(n, todayIso());
          onClose();
        }}
      >
        <NumField label={`Dívida hoje (${loan.borrowedAsset})`} value={v} onChange={setV} placeholder={show(+loan.debt.toFixed(2))} />
        <p className="px-1 text-xs text-muted">Copia o valor que a plataforma mostra agora. Serve para acertar os juros.</p>
        <SheetActions onCancel={onClose} submitLabel="Guardar" disabled={!(n >= 0) || !v.trim()} />
      </form>
    </Sheet>
  );
}
