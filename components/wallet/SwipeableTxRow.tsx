"use client";

import { useEffect, useRef, useState } from "react";
import { CornerDownRight, HandCoins, PencilLine, Split, Trash2 } from "lucide-react";
import { categoryById } from "@/lib/wallet/categories";
import { formatCents, formatDateRelative } from "@/lib/wallet/format";
import type { Account, Transaction } from "@/lib/wallet/types";

/** How far you must swipe to reveal the action button (snap point). */
const PEEK = 96;
/** With "Paguei eu" there are two buttons to reveal. */
const PEEK_TWO = 200;
/** How far past the snap point a swipe goes to trigger an instant delete. */
const FULL_EXTRA = 92;
/** Pointer-move delta below which we don't commit to horizontal vs vertical. */
const DECIDE_THRESHOLD = 6;

export function SwipeableTxRow({
  tx,
  account,
  showAccountBadge,
  isOpen,
  onRequestOpen,
  onClose,
  onDelete,
  onTap,
  shareCents,
  split,
  onShared,
  footer,
  onLongPress,
}: {
  tx: Transaction;
  /** Your share when part of it was paid back (shown under the amount). */
  shareCents?: number;
  /** "root": this one was divided; "part": it came from dividing another. */
  split?: "root" | "part";
  /** Adds the "Paguei eu" button to the swipe actions. */
  onShared?: () => void;
  /** Shown under the row (not swiped with it), e.g. who still owes you. */
  footer?: React.ReactNode;
  /** Holding the row still for a moment (starts picking several). */
  onLongPress?: () => void;
  account: Account | undefined;
  showAccountBadge: boolean;
  isOpen: boolean;
  onRequestOpen: () => void;
  onClose: () => void;
  onDelete: () => void;
  /** Fires on a plain tap (not a swipe, not while open) → opens edit. */
  onTap?: () => void;
}) {
  const cat = categoryById(tx.category);
  const signed = tx.type === "income" ? tx.amountCents : -tx.amountCents;
  const PEEK_W = onShared ? PEEK_TWO : PEEK;
  const FULL = PEEK_W + FULL_EXTRA;

  const [translate, setTranslate] = useState(isOpen ? -PEEK_W : 0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState(false);

  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const startTx = useRef(0);
  const decided = useRef<"horizontal" | "vertical" | null>(null);
  // True after a horizontal swipe so the click that browsers fire on
  // pointer-up doesn't get mistaken for a tap (which would open the editor).
  const swiped = useRef(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  // Sync with parent: when openId changes externally, animate to the new state.
  useEffect(() => {
    if (exiting) return;
    setTranslate(isOpen ? -PEEK_W : 0);
  }, [isOpen, exiting, PEEK_W]);

  const triggerDelete = () => {
    if (exiting) return;
    setExiting(true);
    // Slide off-screen, then call onDelete after the animation.
    setTranslate(-window.innerWidth);
    window.setTimeout(() => onDelete(), 220);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (exiting) return;
    startX.current = e.clientX;
    startY.current = e.clientY;
    startTx.current = translate;
    decided.current = null;
    setDragging(false);
    longPressed.current = false;
    cancelPress();
    if (onLongPress && !isOpen)
      pressTimer.current = setTimeout(() => {
        longPressed.current = true;
        pressTimer.current = null;
        onLongPress();
      }, 450);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (exiting || startX.current == null || startY.current == null) return;
    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;

    if (decided.current === null) {
      if (Math.abs(dx) < DECIDE_THRESHOLD && Math.abs(dy) < DECIDE_THRESHOLD) {
        return;
      }
      decided.current = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
      cancelPress();
      if (decided.current === "horizontal") {
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // capture not supported - that's fine, we still get moves
        }
      }
    }

    if (decided.current !== "horizontal") return;

    // Compute next translate with rubber-banding outside the natural range.
    let next = startTx.current + dx;
    if (next > 0) next = next * 0.2;
    const minAllowed = -FULL * 1.4;
    if (next < minAllowed) next = minAllowed + (next - minAllowed) * 0.2;
    setTranslate(next);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    cancelPress();
    if (exiting) return;
    const wasHorizontal = decided.current === "horizontal";
    swiped.current = wasHorizontal;
    setDragging(false);
    decided.current = null;
    startX.current = null;
    startY.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // not captured
    }
    if (!wasHorizontal) return;

    if (translate <= -FULL) {
      triggerDelete();
    } else if (translate <= -PEEK_W * 0.5) {
      setTranslate(-PEEK_W);
      if (!isOpen) onRequestOpen();
    } else {
      setTranslate(0);
      if (isOpen) onClose();
    }
  };

  const onContentClick = () => {
    if (exiting || dragging) return;
    // The tap that ends a long press doesn't also open the editor.
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    // Swallow the click that follows a swipe gesture.
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    // When the row is open, a tap closes it instead of opening the editor.
    if (isOpen) {
      setTranslate(0);
      onClose();
      return;
    }
    onTap?.();
  };

  return (
    <li className="border-t border-canvas-soft/40 first:border-t-0">
      <div className="relative overflow-hidden">
      {/* Action background (revealed when swiping left). Only there while the
          row is pulled aside: rows with a transparent or translucent
          background otherwise showed the buttons through them. */}
      <div
        style={{ visibility: translate < -0.5 ? "visible" : "hidden" }}
        className="absolute inset-y-0 right-0 flex"
      >
        {onShared && (
          <button
            type="button"
            onClick={() => {
              setTranslate(0);
              onClose();
              onShared();
            }}
            aria-label="Paguei eu"
            tabIndex={isOpen ? 0 : -1}
            className="flex w-[100px] items-center justify-center gap-1.5 bg-[#1e7fd0] text-sm font-medium text-white"
          >
            <HandCoins className="h-4 w-4" /> Paguei eu
          </button>
        )}
        <button
          type="button"
          onClick={triggerDelete}
          aria-label="Apagar transação"
          tabIndex={isOpen ? 0 : -1}
          className={`flex items-center justify-center gap-1.5 bg-danger text-sm font-medium text-white ${onShared ? "w-[100px]" : "w-[120px]"}`}
        >
          <Trash2 className="h-4 w-4" /> Apagar
        </button>
      </div>

      {/* Row content - translatable layer */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onContentClick}
        style={{
          transform: `translateX(${translate}px)`,
          touchAction: "pan-y",
          transition: dragging
            ? "none"
            : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
        onContextMenu={(e) => onLongPress && e.preventDefault()}
        className="flex select-none items-center gap-3 bg-card-bg px-5 py-3 [-webkit-touch-callout:none]"
      >
        <div className="relative h-10 w-10 shrink-0">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-canvas-soft text-lg">
            {cat?.emoji ?? "❓"}
          </div>
          {showAccountBadge && account && (
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-card-bg"
              style={{ background: account.color }}
              aria-label={`Conta: ${account.name}`}
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
            <span className="truncate">{cat?.label ?? "Outras"}</span>
            {split === "root" && <Split className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Dividida" />}
            {split === "part" && (
              <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Vem de uma divisão" />
            )}
            {tx.edited && <PencilLine className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Editada" />}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span>{formatDateRelative(tx.date)}</span>
            {tx.note && <span className="truncate">· {tx.note}</span>}
            {!!tx.mergedIds?.length && (
              <span className="shrink-0 rounded-full bg-canvas-soft px-1.5 text-[10px] font-semibold">
                {tx.mergedIds.length + 1} juntas
              </span>
            )}
          </div>
        </div>
        <span className="shrink-0 text-right">
          <span
            className={`block text-sm font-semibold tabular-nums ${
              signed >= 0 ? "text-success" : "text-ink"
            }`}
          >
            {formatCents(signed, { signed: true })}
          </span>
          {shareCents !== undefined && shareCents !== tx.amountCents && (
            <span className="block text-[11px] tabular-nums text-muted">
              {tx.type === "income"
                ? shareCents > 0
                  ? `${formatCents(tx.amountCents - shareCents)} em acertos`
                  : "tudo em acertos"
                : `tua parte ${formatCents(shareCents)}`}
            </span>
          )}
        </span>
      </div>
      </div>
      {footer}
    </li>
  );
}
