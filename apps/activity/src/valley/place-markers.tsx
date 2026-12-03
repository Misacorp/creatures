/**
 * The small ground pieces every place's seats share, each by name, from the Art session's set `valley-shared-marks`
 * (`sprites/shared-marks.ts`). A creature's shadow belongs to the shared creature figure, not to this file:
 *
 * - `spotMarker(name)`: the in-world mark of an empty or buyable spot, drawn on the ground at the seat in place of a dashed CSS box
 *   (`SeatTarget` `marker`). `seat` is `spot-seat`, `helper` is `spot-creature` (main A), `buy` is `spot-anvil`.
 * - Each marker has a `hover` look (the gold-tinted ring), shown while a hand carrying a creature is over the seat, or the pointer is
 *   on it.
 * - Anchors: the creature's feet (or the anvil's floor) stand on the ring centre, `MARKER_FEET` rows down in the marker, centred on x.
 */
import type { SpriteDef } from '../sprites/sprite-data';
import {
  sharedMark,
  sharedMarkHover,
  sharedMarkSize,
  type HoverMark,
} from '../sprites/shared-marks';
import type { SceneGeometry } from './SceneFrame';
import { At, Pic } from './parts';

/** On the ground, above the canvas and below every creature (a creature's own draw order starts far higher). */
const GROUND_Z = 1;

/** The names of the markers a place can ask for. */
export type SpotMarker = 'seat' | 'helper' | 'buy';

/** The art each marker name stands for. */
export const MARKER_ART = {
  seat: 'spot-seat',
  helper: 'spot-creature',
  buy: 'spot-anvil',
} as const satisfies Record<SpotMarker, HoverMark>;

/** The row of a marker's picture whose ring centre the creature's feet (the anvil's floor) stand on. */
export const MARKER_FEET = {
  seat: 4,
  helper: 15,
  buy: 16,
} as const satisfies Record<SpotMarker, number>;

/** A marker's picture by name (by day). */
export function spotMarker(name: SpotMarker): SpriteDef {
  return sharedMark(MARKER_ART[name]);
}

/** A marker's hover picture by name (by day). */
export function spotMarkerHover(name: SpotMarker): SpriteDef {
  return sharedMarkHover(MARKER_ART[name]);
}

/** The size of a marker in its own pixels. */
export function spotMarkerSize(name: SpotMarker): { w: number; h: number } {
  return sharedMarkSize(MARKER_ART[name]);
}

/**
 * Where a marker's top-left goes for a box (`x`, `y`, `w`, `h` scene pixels): centred across it, with the ring centre on the box's
 * feet row (its last row), so a creature standing in the box stands in the ring.
 */
export function spotMarkerAt(
  name: SpotMarker,
  box: { x: number; y: number; w: number; h: number },
): { x: number; y: number } {
  const size = spotMarkerSize(name);
  return {
    x: box.x + Math.floor((box.w - size.w) / 2),
    y: box.y + box.h - 1 - MARKER_FEET[name],
  };
}

/**
 * A spot marker lying on the ground in a box. `hover` shows the gold-tinted look (a creature is carried over it); the pointer on the
 * seat's target next to it shows it too (stylesheet: `.vy-spot-marker:has(+ .cv-at:hover)`).
 */
export function SpotMarkerArt({
  g,
  name,
  box,
  hover = false,
}: {
  g: SceneGeometry;
  name: SpotMarker;
  box: { x: number; y: number; w: number; h: number };
  hover?: boolean;
}) {
  const at = spotMarkerAt(name, box);
  return (
    <At
      x={g.X(at.x)}
      y={g.Y(at.y)}
      class={hover ? 'vy-spot-marker vy-spot-hover' : 'vy-spot-marker'}
      z={GROUND_Z}
    >
      <span class="vy-spot-rest">
        <Pic sprite={spotMarker(name)} scale={g.s} />
      </span>
      <span class="vy-spot-lit">
        <Pic sprite={spotMarkerHover(name)} scale={g.s} />
      </span>
    </At>
  );
}
