/**
 * Where a creature may stand and be put down in a place's scene (Misa, 2026-11-16: no creature in the sky, none over a tree): the
 * ground a hand may carry one over, and the settling of a put-down creature off whatever it may not stand over. Pure; scene pixels.
 * The Bonfire's resting creatures and the Paddock's roamers follow the same rule, the shared ground (`place-scene.ts`'s
 * `groundBlocks`) says what they may not stand over.
 */
import type { SceneGeometry } from './SceneFrame';
import { GROUND_MARGIN } from './bonfire-cast';
import { CREATURE_PX } from './place-cast';
import { crowded, plateGap, standBounds } from './place-plates';
import type { Rect } from './valley-art';

/**
 * The ground of a place's scene, as the area of a creature's top-left in scene pixels: inside the scene with its plate
 * (`standBounds`), and no higher than `GROUND_MARGIN` of its feet under the horizon (`PlaceLayout.horizon`), so dropping one in the
 * sky clamps it to the meadow.
 */
export function groundArea(g: Pick<SceneGeometry, 'W' | 'H' | 's' | 'top'>, horizon: number): Rect {
  const bounds = standBounds(g);
  const top = Math.max(bounds.y, horizon + GROUND_MARGIN - CREATURE_PX);
  const bottom = bounds.y + bounds.height;
  return { x: bounds.x, y: top, width: bounds.width, height: Math.max(1, bottom - top) };
}

/** Whether a creature with its top-left at `at` would overlap a box. */
function over(at: { x: number; y: number }, r: Rect): boolean {
  return (
    at.x > r.x - CREATURE_PX &&
    at.x < r.x + r.width &&
    at.y > r.y - CREATURE_PX &&
    at.y < r.y + r.height
  );
}

function range(from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = from; i <= to; i += 1) out.push(i);
  return out;
}

/**
 * Where a creature put down at `want` (a top-left in scene pixels) stands: clamped to the ground `area`, and if that is over the
 * dressing, the fire or the corner (`blocks`) or too close to another creature (`others`, a plate's gap), at the nearest free
 * spot of the ground. Searches outwards in whole pixels, so the same drop always gives the same spot; with no free spot at all it
 * stays where it was clamped.
 */
export function settleOnGround(
  want: { x: number; y: number },
  area: Rect,
  blocks: readonly Rect[],
  others: readonly { x: number; y: number }[],
  s: number,
): { x: number; y: number } {
  const gap = plateGap(s);
  const clamp = (v: number, from: number, size: number): number =>
    Math.min(from + Math.max(1, size) - 1, Math.max(from, Math.round(v)));
  const start = { x: clamp(want.x, area.x, area.width), y: clamp(want.y, area.y, area.height) };
  const free = (at: { x: number; y: number }): boolean =>
    !blocks.some((r) => over(at, r)) && !others.some((o) => crowded(o, at, gap));
  if (free(start)) return start;
  const reach = Math.max(area.width, area.height);
  for (let r = 1; r <= reach; r += 1) {
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let dx = -r; dx <= r; dx += 1) {
      // The ring's left and right columns take every row, the columns between only its top and bottom rows.
      const rows = Math.abs(dx) === r ? range(-r, r) : [-r, r];
      for (const dy of rows) {
        const at = { x: start.x + dx, y: start.y + dy };
        if (at.x < area.x || at.x >= area.x + area.width) continue;
        if (at.y < area.y || at.y >= area.y + area.height) continue;
        const d = dx * dx + dy * dy;
        if (d < bestD && free(at)) {
          best = at;
          bestD = d;
        }
      }
    }
    if (best !== null) return best;
  }
  return start;
}

/**
 * Where the creatures a hand put down stand once the seats are as they are now. The hourly seat rotation moves who sits where, so a
 * seat can come up under a creature a hand put there; each hand-placed creature (`placed`, in the order given, each a top-left in
 * scene pixels) keeps its spot unless it is now too close to a seated creature (`seated`) or to one placed before it, and is then
 * settled to the nearest free spot (`settleOnGround`). Pure, so the same seats and drops always give the same spots.
 */
export function resettlePlaced(
  placed: readonly { id: string; x: number; y: number }[],
  seated: readonly { x: number; y: number }[],
  area: Rect,
  blocks: readonly Rect[],
  s: number,
): Record<string, { x: number; y: number }> {
  const gap = plateGap(s);
  const standing: { x: number; y: number }[] = [...seated];
  const out: Record<string, { x: number; y: number }> = {};
  for (const want of placed) {
    const at = standing.some((o) => crowded(o, want, gap))
      ? settleOnGround(want, area, blocks, standing, s)
      : { x: want.x, y: want.y };
    out[want.id] = at;
    standing.push(at);
  }
  return out;
}
