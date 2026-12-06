/**
 * How many of a canvas place's corner tools fit the edge they stand on, and which ones go behind "More" (`valley/PlaceCanvas`
 * `CanvasTools`). Pure, so the rule is tested without a browser.
 */

/** The slots a stretch of `room` px holds, each `step` px (a button and the gap that holds its plate); at least one, `null` when unknown. */
export function slotsIn(room: number, step: number): number | null {
  if (!Number.isFinite(room) || !Number.isFinite(step) || room <= 0 || step <= 0) return null;
  return Math.max(1, Math.floor(room / step));
}

/**
 * Splits `tools` into the ones shown and the ones behind "More", given `slots`, how many buttons the edge holds (More takes one of
 * them). `null`, or at least as many slots as tools: nothing is hidden and there is no More. Otherwise the first `slots - 1` tools
 * stay, in order, and the rest go behind More (with one slot only More is shown).
 */
export function splitTools<T>(
  tools: readonly T[],
  slots: number | null,
): { shown: readonly T[]; hidden: readonly T[] } {
  if (slots === null || tools.length <= slots) return { shown: tools, hidden: [] };
  const keep = Math.max(0, Math.floor(slots) - 1);
  return { shown: tools.slice(0, keep), hidden: tools.slice(keep) };
}

/** The tighter of two limits, either of which may be absent (`null` or `undefined`). */
export function tighter(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a === null || a === undefined) return b ?? null;
  if (b === null || b === undefined) return a;
  return Math.min(a, b);
}
