/**
 * The pieces of the builders' corner (`builders-corner.ts` lays them out, `BonfireCanvas.tsx` draws it), by name: the one place that
 * reads the Art session's set `valley-builders-corner` (night is the set's main palette, `alts.day` the recolour of the same pixels, as
 * the Forge's interior does). Wiring the set into the game was approved by the lead, 2026-11-15, so the concept set stays in the library
 * as it is. Every piece stands on its last row (its base row); the layout places them by it.
 *
 * | name                    | size            | what it is                                                        |
 * | ----------------------- | --------------- | ----------------------------------------------------------------- |
 * | `table`                 | 32x20           | the construction table with the plan (main A, Misa's pick)        |
 * | `tarp`                  | 48x24           | the canvas awning; the table stands under it, at its x 8          |
 * | `sawhorse`              | 16x12           | a sawhorse with a plank                                           |
 * | `planks`                | 20x8            | a stack of planks                                                 |
 * | `toolbox`               | 12x8            | a toolbox                                                         |
 * | `pile-stone-s/m/l`      | 14x5, 22x9, 26x13 | cut stone, by how full the project is                           |
 * | `pile-timber-s/m/l`     | 10x10, 14x14, 23x14 | logs                                                          |
 * | `pile-bags-s/m/l`       | 9x9, 17x13, 25x13 | sacks                                                           |
 * | `help-flag`             | 8x16            | a stake with a teal flag: marks the empty helper spot             |
 * | `worksite-ground-s/m/l` | 48x20, 80x28, 112x36 | the site's trodden ground (`cornerGround`), `valley-shared-marks` |
 */
import { VALLEY_BUILDERS_CORNER_CONCEPTS } from '../sprites/concepts/valley-builders-corner';
import { sharedMark, sharedMarkSize, type SharedMark } from '../sprites/shared-marks';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';

export const PILE_MATERIALS = ['timber', 'stone', 'bags'] as const;
export type PileMaterial = (typeof PILE_MATERIALS)[number];
export const PILE_SIZES = ['s', 'm', 'l'] as const;
export type PileSize = (typeof PILE_SIZES)[number];

export type CornerPiece =
  | 'table'
  | 'tarp'
  | 'sawhorse'
  | 'planks'
  | 'toolbox'
  | 'help-flag'
  | `pile-${PileMaterial}-${PileSize}`;

const cache = new Map<string, SpriteDef>();

/** A piece of the corner by name, by day. Cached. */
export function cornerSprite(piece: CornerPiece): SpriteDef {
  const hit = cache.get(piece);
  if (hit !== undefined) return hit;
  const concept = VALLEY_BUILDERS_CORNER_CONCEPTS.sprites[piece];
  if (concept === undefined) throw new Error(`valley-builders-corner has no ${piece}`);
  const day = concept.alts?.['day'];
  const sprite = day === undefined ? concept.sprite : swapPalette(concept.sprite, day);
  cache.set(piece, sprite);
  return sprite;
}

/** A piece's size in its own pixels. */
export function cornerSize(piece: CornerPiece): { w: number; h: number } {
  const sprite = cornerSprite(piece);
  return { w: sprite.rows[0]?.length ?? 0, h: sprite.rows.length };
}

/** The ground patches by name, smallest first, with the widest corner each is picked for (its own width). */
const GROUNDS = ['worksite-ground-s', 'worksite-ground-m', 'worksite-ground-l'] as const;

/**
 * The patch of trodden ground under a corner `width` art pixels wide: the largest of `worksite-ground-s/m/l` that is no wider than the
 * corner (an 80 wide corner gets the 80x28 one), else the smallest. The patch has a dithered organic edge, no straight sides.
 */
export function cornerGround(width: number): {
  name: SharedMark;
  sprite: SpriteDef;
  w: number;
  h: number;
} {
  let name: SharedMark = GROUNDS[0];
  for (const candidate of GROUNDS) if (sharedMarkSize(candidate).w <= width) name = candidate;
  return { name, sprite: sharedMark(name), ...sharedMarkSize(name) };
}

/**
 * Where the patch's top-left goes from the corner's top-left: centred across the corner, its bottom a couple of rows under the front row
 * (`feet`, where the helper stands), so the back row and the feet both stand on dirt.
 */
export function cornerGroundAt(
  corner: { w: number; h: number; feet: number },
  ground: { w: number; h: number },
): { x: number; y: number } {
  const y = Math.min(corner.h - ground.h, corner.feet + 3 - ground.h);
  return { x: Math.floor((corner.w - ground.w) / 2), y: Math.max(0, y) };
}
