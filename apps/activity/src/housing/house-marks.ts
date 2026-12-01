/**
 * The mark of an empty furniture spot: the Art session's `valley-shared-marks` slot marks (`slot-floor-left/mid/right`, 4x8 each, a
 * three-slice stretched to the spot's width with its floor line on row 7, and `slot-wall`, 20x16, centred on the spot's x with its top
 * at the spot's y). Pure: sprites and boxes in, sprites and boxes out; no House imports beyond the spot's type, so it can be lifted.
 *
 * Wanted from the valley session: `sprites/shared-marks.ts` (`SharedMark`, `sharedMark`) to know these names; until it does the concept
 * set is read here (the same `alts.day` swap).
 */
import { VALLEY_SHARED_MARKS_CONCEPTS } from '../sprites/concepts/valley-shared-marks';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';

export type MarkLook = 'day' | 'night';
export type MarkKind = 'floor' | 'wall';

/** The spot types that stand on the ground (the mark's baseline is the floor line) and those that hang (the mark is a nail). */
const FLOOR_TYPES = new Set([
  'floor-large',
  'floor-small',
  'rug',
  'yard-large',
  'yard-small',
  'fence',
  'poolside',
  'water',
  'porch',
]);
const WALL_TYPES = new Set(['window', 'wall-large', 'wall-small', 'ceiling']);

/** Which mark an empty spot of this type wears, or null (a display has none). */
export function markKindOf(type: string): MarkKind | null {
  return FLOOR_TYPES.has(type) ? 'floor' : WALL_TYPES.has(type) ? 'wall' : null;
}

/** The mark's slice width and height in art pixels. */
const SLICE = 4;
const FLOOR_H = 8;
export const WALL_MARK = { w: 20, h: 16 } as const;

type Concept = (typeof VALLEY_SHARED_MARKS_CONCEPTS.sprites)[string];
const cache = new Map<string, SpriteDef>();

function look(name: string, mood: MarkLook, hover: boolean): SpriteDef {
  const key = `${name}:${mood}:${String(hover)}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const concept: Concept | undefined = VALLEY_SHARED_MARKS_CONCEPTS.sprites[name];
  if (concept === undefined) throw new Error(`valley-shared-marks has no ${name}`);
  let sprite: SpriteDef;
  if (hover) {
    const variant = concept.variants?.[mood === 'day' ? 'hover-day' : 'hover'];
    sprite = variant ?? concept.sprite;
  } else {
    const day = concept.alts?.['day'];
    sprite =
      mood === 'day' && day !== undefined ? swapPalette(concept.sprite, day) : concept.sprite;
  }
  cache.set(key, sprite);
  return sprite;
}

/** The floor mark for a spot `width` art pixels wide: left slice, as many middle tiles as fit, right slice (widths round up to 4). */
export function floorMark(width: number, mood: MarkLook, hover: boolean): SpriteDef {
  const key = `floor:${String(width)}:${mood}:${String(hover)}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const left = look('slot-floor-left', mood, hover);
  const mid = look('slot-floor-mid', mood, hover);
  const right = look('slot-floor-right', mood, hover);
  const middles = Math.max(0, Math.ceil(width / SLICE) - 2);
  const sprite: SpriteDef = {
    // Each slice's palette holds only the colours it uses (the right one has the corner's ink): the three together make the sprite's.
    palette: { ...left.palette, ...mid.palette, ...right.palette },
    rows: left.rows.map(
      (row, i) => row + (mid.rows[i] ?? '').repeat(middles) + (right.rows[i] ?? ''),
    ),
  };
  cache.set(key, sprite);
  return sprite;
}

/** The wall mark (one size). */
export function wallMark(mood: MarkLook, hover: boolean): SpriteDef {
  return look('slot-wall', mood, hover);
}

export interface MarkBox {
  id: string;
  kind: MarkKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where a spot's mark lies, in the spot's own (scene) pixels: a floor mark on the spot's floor line, a wall mark centred under its top. */
export function markBox(spot: { x: number; y: number; w: number; h: number }, kind: MarkKind) {
  if (kind === 'wall') {
    return {
      x: Math.round(spot.x + spot.w / 2 - WALL_MARK.w / 2),
      y: spot.y,
      w: WALL_MARK.w,
      h: WALL_MARK.h,
    };
  }
  const w = Math.max(2 * SLICE, Math.ceil(spot.w / SLICE) * SLICE);
  return { x: spot.x, y: spot.y + spot.h - FLOOR_H, w, h: FLOOR_H };
}

const meets = (a: MarkBox, b: MarkBox): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Which marks to draw so that none meets another: the smaller spot's mark wins (a lamp's slot inside a big floor spot), the bigger
 * one's is left out while it would collide. Returns the ids to draw.
 */
export function visibleMarks(
  spots: readonly { id: string; type: string; x: number; y: number; w: number; h: number }[],
): Set<string> {
  const boxes: MarkBox[] = [];
  for (const spot of spots) {
    const kind = markKindOf(spot.type);
    if (kind !== null) boxes.push({ id: spot.id, kind, ...markBox(spot, kind) });
  }
  const area = new Map(spots.map((s) => [s.id, s.w * s.h]));
  boxes.sort((a, b) => (area.get(a.id) ?? 0) - (area.get(b.id) ?? 0) || a.id.localeCompare(b.id));
  const shown: MarkBox[] = [];
  for (const box of boxes) if (!shown.some((s) => meets(s, box))) shown.push(box);
  return new Set(shown.map((b) => b.id));
}
