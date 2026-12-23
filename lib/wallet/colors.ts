/** The colour swatches used across the app (accounts, trips, projects…), in rainbow order. */
export const ACCOUNT_COLORS = [
  "#0e0e10", // ink (default)
  "#6b7280", // grey
  "#ef4444", // red
  "#f97316", // orange
  "#f59e0b", // amber
  "#eab308", // yellow
  "#84cc16", // lime
  "#22c55e", // green
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#0ea5e9", // sky
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#7c3aed", // purple
  "#d946ef", // fuchsia
  "#ec4899", // pink
  "#9f1239", // bordeaux
  "#7c4a1e", // brown
  "#a16207", // caramel
  "#c8a97e", // beige
  "#65741f", // olive
  "#166534", // dark green
  "#1e3a8a", // navy
] as const;

export const DEFAULT_ACCOUNT_COLOR = ACCOUNT_COLORS[0];

/** Legacy purple values that used to live in the palette. Re-mapped to the
 *  new default at read time so accounts created before the monochrome flip
 *  don't keep their purple swatch. */
const LEGACY_TO_DEFAULT = new Set(["#7c5cf5", "#8b5cf6", "#a594f9"]);

export function normaliseAccountColor(color: string): string {
  return LEGACY_TO_DEFAULT.has(color.toLowerCase())
    ? DEFAULT_ACCOUNT_COLOR
    : color;
}
