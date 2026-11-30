/**
 * The small ground pieces every place's seats share, each by name so the final art swaps in with one edit here (the Art session draws
 * them; these are placeholders until it hands them over). A creature's shadow belongs to the shared creature figure, not to this file:
 *
 * - `spotMarker(name)`: the in-world mark of an empty or buyable spot (a seat, a helper's spot, the next anvil), drawn on the ground at
 *   the seat in place of a dashed CSS box (`SeatTarget` `marker`). Today a ring.
 */
import type { SpriteDef } from '../sprites/sprite-data';
import type { SceneGeometry } from './SceneFrame';
import { At, Pic } from './parts';

/** On the ground, above the canvas and below every creature (a creature's own draw order starts far higher). */
const GROUND_Z = 1;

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
      z={GROUND_Z}
    >
      <Pic sprite={spotMarker(name)} scale={g.s} />
    </At>
  );
}
