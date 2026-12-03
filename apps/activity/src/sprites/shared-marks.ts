/**
 * The Art session's set `valley-shared-marks`, by name, drawn by day (night is the set's main palette, `alts.day` the recolour of the
 * same pixels; the hover look is its own variant because variants take no `alts`). Cached. All `free` art without an outline:
 *
 * | name                              | size                 | stands                                                     |
 * | --------------------------------- | -------------------- | ---------------------------------------------------------- |
 * | `worksite-ground-s/m/l`           | 48x20, 80x28, 112x36 | centred on the site                                        |
 * | `spot-creature`                   | 20x20                | the creature's feet on the ring centre, y 15, centred on x |
 * | `spot-seat`                       | 20x10                | feet on the ring centre, y 4 to 5                          |
 * | `spot-anvil`                      | 24x20                | the floor ring at y 16 is where the anvil stands           |
 * | `shadow-s/m/l`                    | 12x3, 16x4, 24x5     | centred on x, top row on the row under the feet            |
 * | `slot-floor-left/mid/right`       | 4x8 each             | a furniture spot's floor mark, three-sliced to the spot's  |
 * |                                   |                      | width, baseline on row 7 (hover look too)                  |
 * | `slot-floor-20/64`                | 20x8, 64x8           | previews of the floor mark, composed from the slices       |
 * | `slot-wall`                       | 20x16                | a wall, window or ceiling spot: centred on x, top at y     |
 */
import { swapPalette, type SpriteDef } from './sprite-data';
import { VALLEY_SHARED_MARKS_CONCEPTS } from './concepts/valley-shared-marks';

export type SharedMark =
  | 'worksite-ground-s'
  | 'worksite-ground-m'
  | 'worksite-ground-l'
  | 'spot-creature'
  | 'spot-seat'
  | 'spot-anvil'
  | 'shadow-s'
  | 'shadow-m'
  | 'shadow-l'
  | 'slot-floor-left'
  | 'slot-floor-mid'
  | 'slot-floor-right'
  | 'slot-floor-20'
  | 'slot-floor-64'
  | 'slot-wall';

/** The marks that have a hover look. */
export type HoverMark =
  | 'spot-creature'
  | 'spot-seat'
  | 'spot-anvil'
  | 'slot-floor-left'
  | 'slot-floor-mid'
  | 'slot-floor-right'
  | 'slot-floor-20'
  | 'slot-floor-64'
  | 'slot-wall';

const cache = new Map<string, SpriteDef>();

function entry(name: SharedMark) {
  const concept = VALLEY_SHARED_MARKS_CONCEPTS.sprites[name];
  if (concept === undefined) throw new Error(`valley-shared-marks has no ${name}`);
  return concept;
}

/** Which light a mark is drawn in: `day` (the set's `alts.day`) or `night` (the set's own palette, for twilight and night). */
export type MarkLook = 'day' | 'night';

/** A mark by name, in its day look unless `night` is asked for. */
export function sharedMark(name: SharedMark, look: MarkLook = 'day'): SpriteDef {
  const key = look === 'day' ? name : `${name}#night`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const concept = entry(name);
  const day = concept.alts?.['day'];
  const sprite =
    look === 'night' || day === undefined ? concept.sprite : swapPalette(concept.sprite, day);
  cache.set(key, sprite);
  return sprite;
}

/**
 * A spot mark's hover look (a brighter, gold-tinted ring): the variant `hover-day` by day, `hover` at night (variants take no
 * `alts`, so each light is its own variant).
 */
export function sharedMarkHover(name: HoverMark, look: MarkLook = 'day'): SpriteDef {
  const variant = look === 'day' ? 'hover-day' : 'hover';
  const key = `${name}#${variant}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const sprite = entry(name).variants?.[variant];
  if (sprite === undefined) throw new Error(`valley-shared-marks ${name} has no ${variant}`);
  cache.set(key, sprite);
  return sprite;
}

/** A mark's size in its own pixels. */
export function sharedMarkSize(name: SharedMark): { w: number; h: number } {
  const sprite = sharedMark(name);
  return { w: sprite.rows[0]?.length ?? 0, h: sprite.rows.length };
}
