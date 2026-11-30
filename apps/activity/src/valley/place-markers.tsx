/**
 * The small ground pieces every place's creatures and seats share, each by name so the final art swaps in with one edit here (the
 * Art session draws them; these are placeholders until it hands them over):
 *
 * - `spotMarker(name)`: the in-world mark of an empty or buyable spot (a seat, a helper's spot, the next anvil), drawn on the ground at
 *   the seat in place of a dashed CSS box (`SeatTarget` `marker`). Today a ring.
 * - `GroundShadow`: the shadow under a creature's feet. Today an ellipse. Every creature a place draws stands on one.
 */
import type { SpriteDef } from '../sprites/sprite-data';
import type { SceneGeometry } from './SceneFrame';
import { At, Pic } from './parts';

/** The names of the markers a place can ask for. */
export type SpotMarker = 'seat' | 'helper' | 'buy';

const RING: SpriteDef = {
  rows: ['...xxxxxxxx...', '.xx........xx.', 'x............x', '.xx........xx.', '...xxxxxxxx...'],
  palette: { x: '#e8dcc0' },
};

const MARKERS: Readonly<Record<SpotMarker, SpriteDef>> = { seat: RING, helper: RING, buy: RING };

/** A marker's picture by name. */
export function spotMarker(name: SpotMarker): SpriteDef {
  return MARKERS[name];
}

/** The size of a marker in its own pixels. */
export function spotMarkerSize(name: SpotMarker): { w: number; h: number } {
  const sprite = spotMarker(name);
  return { w: sprite.rows[0]?.length ?? 0, h: sprite.rows.length };
}

const SHADOW: SpriteDef = {
  rows: ['...xxxxxx...', '.xxxxxxxxxx.', '.xxxxxxxxxx.', '...xxxxxx...'],
  palette: { x: '#000000' },
};

/** The shadow's size in its own pixels. */
export const SHADOW_PX = { w: 12, h: 4 } as const;

/** Under every creature and above the ground (a creature's own draw order starts far higher). */
export const SHADOW_Z = 1;

/**
 * The shadow of a creature whose feet stand at (`feetX`, `feetY`) scene pixels (the middle of its bottom edge). Decoration only.
 */
export function GroundShadow({
  g,
  feetX,
  feetY,
}: {
  g: SceneGeometry;
  feetX: number;
  feetY: number;
}) {
  return (
    <At
      x={g.X(feetX - SHADOW_PX.w / 2)}
      y={g.Y(feetY - SHADOW_PX.h / 2)}
      class="vy-shadow"
      z={SHADOW_Z}
    >
      <Pic sprite={SHADOW} scale={g.s} />
    </At>
  );
}

/** A spot marker lying on the ground in a box (`x`, `y`, `w`, `h` scene pixels): centred across it, on its bottom edge. */
export function SpotMarkerArt({
  g,
  name,
  box,
}: {
  g: SceneGeometry;
  name: SpotMarker;
  box: { x: number; y: number; w: number; h: number };
}) {
  const size = spotMarkerSize(name);
  return (
    <At
      x={g.X(box.x + (box.w - size.w) / 2)}
      y={g.Y(box.y + box.h - size.h)}
      class="vy-spot-marker"
      z={SHADOW_Z}
    >
      <Pic sprite={spotMarker(name)} scale={g.s} />
    </At>
  );
}
