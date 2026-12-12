// How the phone nav is arranged, without any UI: each bar holds up to five
// icons and may hold fewer. Same rules as the Agiliz app's nav.

export const PER_BAR = 5;

/** Valid when it holds exactly today's ids, each once, and no bar has more than five. */
export function validBars(o: unknown, ids: string[]): o is string[][] {
  if (!Array.isArray(o) || !o.every((b) => Array.isArray(b) && b.length <= PER_BAR && b.every((id) => typeof id === "string")))
    return false;
  const all = (o as string[][]).flat();
  return all.length === ids.length && ids.every((id) => all.includes(id));
}

/**
 * The icon at `from` is dropped on `to`. On an empty spot of another bar it
 * moves bars; on top of an icon it goes in before it if that bar still has
 * room, otherwise the two swap.
 */
export function moveInBars(
  bars: string[][],
  from: { bar: number; pos: number },
  to: { bar: number; pos: number | null }
): string[][] {
  const next = bars.map((b) => [...b]);
  const id = next[from.bar]?.[from.pos];
  if (id === undefined || !next[to.bar]) return bars;
  const same = from.bar === to.bar;
  if (to.pos === null) {
    if (same || next[to.bar].length >= PER_BAR) return bars;
    next[from.bar].splice(from.pos, 1);
    next[to.bar].push(id);
  } else if (same || next[to.bar].length >= PER_BAR) {
    const other = next[to.bar][to.pos];
    if (other === undefined || other === id) return bars;
    next[to.bar][to.pos] = id;
    next[from.bar][from.pos] = other;
  } else {
    next[from.bar].splice(from.pos, 1);
    next[to.bar].splice(to.pos, 0, id);
  }
  return next;
}

/**
 * An arrangement saved before the app gained (or lost) a tab: what no longer
 * exists goes, what's new joins the last bar with room (or a new bar).
 * Anything that isn't an arrangement comes back as it was.
 */
export function completeBars(o: unknown, ids: string[]): unknown {
  if (!Array.isArray(o) || !o.every((b) => Array.isArray(b) && b.every((id) => typeof id === "string"))) return o;
  const seen = new Set<string>();
  const bars = (o as string[][]).map((b) => b.filter((id) => ids.includes(id) && !seen.has(id) && !!seen.add(id)));
  for (const id of ids.filter((x) => !seen.has(x))) {
    const withRoom = bars.findLast((b) => b.length > 0 && b.length < PER_BAR) ?? bars.find((b) => b.length === 0);
    if (withRoom) withRoom.push(id);
    else bars.push([id]);
  }
  return bars;
}
