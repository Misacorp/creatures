/**
 * The meadow under a place's working area, dressed: on a tall phone the room under the stall or the yard is a screen of bare grass
 * (the art session's audit, 2026-11-30). A few low pieces (flowers, rocks, bushes) are scattered across it, in rows that stagger, down to
 * the bottom edge; nothing quiet stands over the builders' corner or in the way of a plate. No plate and no tap. Pure; scene pixels.
 */
import { WORLD_MAP_SPRITE_DATA } from '../sprites/data/world-map-sprites';
import type { SpriteDef } from '../sprites/sprite-data';
import { CORNER } from './builders-corner';
import type { PlaceLayout } from './place-layout';
import type { SceneGeometry } from './SceneFrame';
import type { Placement } from './valley-art';

/** Scene pixels between two rows of pieces, and between two pieces in a row. */
const ROW_STEP = 20;
const PIECE_STEP = 34;
/** Rows start this far under the area's bottom (its plates hang there) and stop this far above the bottom edge. */
const GAP_TOP = 12;
const GAP_BOTTOM = 4;

const KINDS = ['flowers', 'rock', 'bush', 'flowers'] as const;

const widthOf = (sprite: SpriteDef): number => sprite.rows[0]?.length ?? 0;

/**
 * Pieces under the area whose bottom row is `areaBottom` (scene rows, the front plates included), over the whole width, left off the
 * corner's ground (`lay.corner`, with a margin).
 */
export function lowerMeadow(
  g: Pick<SceneGeometry, 'W' | 'H'>,
  lay: Pick<PlaceLayout, 'corner'>,
  areaBottom: number,
): Placement[] {
  const wm = WORLD_MAP_SPRITE_DATA;
  const out: Placement[] = [];
  const corner = lay.corner;
  for (
    let row = 0, base = areaBottom + GAP_TOP;
    base < g.H - GAP_BOTTOM;
    row += 1, base += ROW_STEP
  ) {
    for (let k = 0, x = 6 + (row % 2) * (PIECE_STEP / 2); x < g.W - 8; k += 1, x += PIECE_STEP) {
      const sprite = wm[KINDS[(k + row) % KINDS.length] ?? 'flowers'];
      const y = base - sprite.rows.length;
      const w = widthOf(sprite);
      const onCorner =
        corner !== null &&
        x + w > corner.x - 4 &&
        x < corner.x + CORNER.w + 4 &&
        base > corner.y - 4 &&
        y < corner.y + CORNER.h + 4;
      if (!onCorner) out.push({ sprite, x, y });
    }
  }
  return out;
}
