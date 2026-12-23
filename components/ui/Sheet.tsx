"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

/**
 * Minimal bottom-sheet primitive: fixed overlay + slide-up panel.
 * Closes on backdrop tap or Escape. Locks body scroll while open.
 *
 * While open, sets `document.body.dataset.sheetOpen = "true"` (refcounted so
 * nested sheets work). The floating BottomNav listens to that attribute via
 * CSS to fade itself out - without that, on iOS Safari the navbar can sit
 * on top of the sheet's action buttons even with z-50, because fixed-element
 * stacking quirks ignore plain z-index in some PWA contexts.
 */
export function Sheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Refcounted body data attribute so nested sheets correctly hide/show the navbar.
  useEffect(() => {
    if (!open) return;
    const body = document.body;
    const count = Number(body.dataset.sheetCount ?? "0") + 1;
    body.dataset.sheetCount = String(count);
    body.dataset.sheetOpen = "true";
    return () => {
      const next = Number(body.dataset.sheetCount ?? "1") - 1;
      if (next <= 0) {
        delete body.dataset.sheetCount;
        delete body.dataset.sheetOpen;
      } else {
        body.dataset.sheetCount = String(next);
      }
    };
  }, [open]);

  // A closed panel is pushed down by its own height *and* made invisible.
  // In the installed iOS PWA a fixed `inset-0` box can stop short of the
  // screen's bottom edge (above the home indicator), so translate-y-full
  // alone leaves the panel's top - grab handle and upward shadow - peeking
  // out below the nav. Visibility flips at the end of the slide-out (it's in
  // the transition list), so the closing animation still plays.
  // Rendered into <body>, not where the component sits. Inside the page's
  // scrolling <main>, iOS Safari clips "fixed" elements to that scroll box:
  // the dimmed backdrop covered only the page column, leaving the header and
  // side margins bright (and could cut the panel). A portal escapes it.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return null;

  return createPortal(
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-[60] transition ${
        open ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      {/* The dimmed backdrop only has a colour while open. Kept transparent
          (and invisible) when closed: iOS 26 tints the status bar from fixed
          elements at the top of the screen and ignores their opacity, so a
          closed sheet's backdrop greyed the strip behind the clock. */}
      <div
        onClick={onClose}
        className={`absolute inset-0 transition-[background-color,visibility] duration-300 ${
          open ? "visible bg-elevated/40" : "invisible bg-transparent"
        }`}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-[480px] flex-col rounded-t-3xl bg-card-bg px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-[0_-12px_40px_-12px_rgba(15,12,41,0.35)] transition-[transform,visibility] duration-300 ${
          open ? "visible translate-y-0" : "invisible translate-y-full"
        }`}
      >
        <div className="mx-auto mb-2 h-1.5 w-10 shrink-0 rounded-full bg-muted/30" />
        {/* Tall forms scroll inside the panel instead of running off-screen. */}
        <div className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1">{children}</div>
      </div>
    </div>,
    document.body
  );
}

const noopSubscribe = () => () => {};
