"use client";

import { Check } from "lucide-react";
import { ACCOUNT_COLORS } from "@/lib/wallet/colors";

/** Light colours get a dark tick, so it stays visible on beige or yellow. */
function isLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

/**
 * The colour swatches every form uses (accounts, trips, projects, events…),
 * plus a rainbow swatch that opens the system colour picker for any colour.
 * Renders the swatches only: wrap them in the form's own flex row.
 */
export function ColorSwatches({
  value,
  onChange,
  size = 32,
}: {
  value: string;
  onChange: (color: string) => void;
  size?: number;
}) {
  const v = value.toLowerCase();
  const custom = !ACCOUNT_COLORS.some((c) => c === v);
  const swatch = (c: string) => (
    <button
      key={c}
      type="button"
      onClick={() => onChange(c)}
      aria-label={`Cor ${c}`}
      className={`relative shrink-0 rounded-full transition active:scale-95 ${v === c.toLowerCase() ? "ring-2 ring-ink ring-offset-2" : ""}`}
      // Inset outline: the black swatch vanished on dark backgrounds.
      style={{ width: size, height: size, background: c, boxShadow: "inset 0 0 0 1px rgba(127,127,127,0.4)" }}
    >
      {v === c.toLowerCase() && (
        <Check className={`absolute inset-0 m-auto h-4 w-4 ${isLight(c) ? "text-[#0e0e10]" : "text-white"}`} />
      )}
    </button>
  );
  return (
    <>
      {ACCOUNT_COLORS.map(swatch)}
      {custom && value && swatch(value)}
      <label
        aria-label="Outra cor"
        title="Outra cor"
        className="relative shrink-0 cursor-pointer overflow-hidden rounded-full transition active:scale-95"
        style={{
          width: size,
          height: size,
          background: "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #7c3aed, #ec4899, #ef4444)",
          boxShadow: "inset 0 0 0 1px rgba(127,127,127,0.4)",
        }}
      >
        <span className="absolute inset-[30%] rounded-full bg-card-bg" />
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#7c4a1e"}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </>
  );
}
