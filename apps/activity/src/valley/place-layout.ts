/**
 * The one layout solver of the places that have a builders' corner (the Bonfire, the Paddock, the Market, the School) and of the
 * visitor's stall, which has none (the rule is "A place is a canvas" in `ux-patterns.md`). Each place says only what its working area
 * is (`WorkArea`: its sides, the row its front feet stand on, what hangs under them) and gets the scene's pixel scale and where
 * everything stands. Pure: sizes go in, numbers come out. The Fairground (1 to 5, decision 2026-11-24) and the Forge (own formula,
 * decision 2026-11-16) keep their own fits and call `largestScale` with them.
 *
 * The working area, in art pixels from the place's art top-left: `left` to `right` is the creatures' reach round the art, and the
 * corner stands
 * - beside it at the bottom right on a window wide enough for both (`mode: 'beside'`: its feet level with the front feet), else
 * - under it (`'below'`, a phone), else
 * - nowhere (`'none'`: no project, the area uses the whole height).
 */
import type { SceneGeometry } from './SceneFrame';
import { CORNER } from './builders-corner';
import { PLATE_ROW_PX } from './place-plates';
import { SKY_BELOW_ART_TOP, type ArtBox } from './place-scene';

/** The pixel scales a scene may take (whole numbers): at least the phone's, at most the one at which a creature is 128 CSS px. */
export const SCALE = { min: 3, max: 8 } as const;

/**
 * The largest whole scale of `range` (default `SCALE`) at which `fits` says yes; `fits` gets the scale and the window's size in
 * scene pixels at it. The range's lowest scale is the floor: it is returned without asking. The one loop every place's scale is.
 */
export function largestScale(
  width: number,
  height: number,
  fits: (s: number, w: number, h: number) => boolean,
  range: { min: number; max: number } = SCALE,
): number {
  for (let s = range.max; s > range.min; s -= 1) {
    if (fits(s, Math.ceil(width / s), Math.ceil(height / s))) return s;
  }
  return range.min;
}

export type CornerMode = 'none' | 'beside' | 'below';

/** Scene pixels from the scene's top to the art's top before any spare height (the hills show above it). */
export const ART_Y = 10;
/**
 * The one horizon rule (the art session's consistency pass, 2026-11-30): where the sky meets the grass is at this share of the
 * scene's height in every place, so a phone shows the same horizon wherever you stand (it was 205 to 350 CSS px, by place). The art's
 * top is `SKY_BELOW_ART_TOP` above it. It is held between the top (the art at `ART_Y`) and the lowest row at which the working area
 * (and the corner) still fits, so the art never floats and nothing is pushed off; the room left over is sky above and ground below,
 * the ground dressed (`edgeDressing`), never one empty band.
 */
export const HORIZON_SHARE = 0.3;

/** Scene pixels the corner stands under the working area, below it. */
const GAP_BELOW = 2;

/** What a place's creatures and plates take of the scene, in art pixels from the art's top-left. */
export interface WorkArea {
  /** The area's left and right edges (creatures' sides included). */
  left: number;
  right: number;
  /** The width a window must at least show. */
  narrow: number;
  /** The row the front seat's feet stand on. */
  frontFeet: number;
  /** Scene pixels under the front feet (plates, buttons) at scale `s`. */
  under: (s: number) => number;
  /** The art's size in its own pixels. */
  art: { width: number; height: number };
  /** The row the corner's feet are level with beside the area; the front feet by default. */
  levelFeet?: number;
}

export interface PlaceFit {
  area: WorkArea;
  /** Whether a builders' corner stands (a place with none, such as the visitor's stall, says false). */
  corner: boolean;
  /** The horizon's share of the scene's height where a place truly differs from `HORIZON_SHARE` (none does today). */
  horizon?: number;
  /** Scene pixels the corner stands from the area, beside it. 10 by default. */
  gapBeside?: number;
  /** Scene pixels the area keeps from each side edge. 6 by default. */
  edge?: number;
}

export interface PlaceLayout {
  mode: CornerMode;
  /** The art's box in scene pixels. */
  box: ArtBox;
  /** The scene row where the sky meets the grass. */
  horizon: number;
  /** The corner's top-left in scene pixels (null with no corner). */
  corner: { x: number; y: number } | null;
  /** The working area's left and right edges in scene pixels, corner included. */
  extent: { left: number; right: number };
  /** The working area's left and right edges in scene pixels, corner left out. */
  ring: { left: number; right: number };
}

const gapOf = (fit: PlaceFit): number => fit.gapBeside ?? 10;
const edgeOf = (fit: PlaceFit): number => fit.edge ?? 6;

/** The width the area and the corner side by side need. */
function besideWidth(fit: PlaceFit): number {
  const a = fit.area;
  return a.right + gapOf(fit) + CORNER.w - a.left + 2 * edgeOf(fit);
}

/** Where the corner stands in a scene `width` scene pixels wide. */
export function modeFor(width: number, fit: PlaceFit): CornerMode {
  if (!fit.corner) return 'none';
  return width >= besideWidth(fit) ? 'beside' : 'below';
}

/** Scene pixels the corner takes at the bottom (its feet, its plate under them, a little grass). */
const cornerRows = (s: number): number => CORNER.feet + Math.ceil(PLATE_ROW_PX / s) + 2;

/** The width and the height (at scale `s`) the working area needs, in scene pixels. */
function needed(mode: CornerMode, fit: PlaceFit, s: number): { w: number; h: number } {
  const a = fit.area;
  const ringW = a.narrow + 2 * edgeOf(fit);
  const ringH = ART_Y + a.frontFeet + a.under(s) + 2;
  if (mode === 'beside') return { w: besideWidth(fit), h: ringH };
  if (mode === 'none') return { w: ringW, h: ringH };
  return {
    w: Math.max(ringW, CORNER.w + 2 * edgeOf(fit)),
    h: ringH + GAP_BELOW + cornerRows(s),
  };
}

/**
 * A scene's one pixel scale (Misa, 2026-11-15: on a laptop the fire "was small in a big field"): the largest whole number of `SCALE`
 * at which the working area fits both ways, so it fills the window's height (or its width, on a narrow one). It depends on the window
 * and on whether there is a corner, never on who is there, so the scene keeps its size while you are in it.
 */
export function placeScale(width: number, height: number, fit: PlaceFit): number {
  return largestScale(width, height, (s, w, h) => {
    const need = needed(modeFor(w, fit), fit, s);
    return w >= need.w && h >= need.h;
  });
}

/**
 * Where everything stands in a scene of `g`'s size: the working area is centred sideways. Under the area the corner stands at the
 * bottom of the screen; the art stands from the shared horizon (`HORIZON_SHARE`).
 */
export function placeLayout(
  g: Pick<SceneGeometry, 'W' | 'H' | 'cx' | 's'>,
  fit: PlaceFit,
): PlaceLayout {
  const a = fit.area;
  const gap = gapOf(fit);
  const mode = modeFor(g.W, fit);
  const need = needed(mode, fit, g.s);
  const underArea = a.frontFeet + a.under(g.s);
  const cornerY = g.H - cornerRows(g.s) - 2;
  // The horizon sits at its share of the height, held where the art starts at `ART_Y` at the highest and the area still fits at the lowest.
  const lowest = ART_Y + Math.max(0, g.H - need.h);
  const y = Math.min(
    lowest,
    Math.max(ART_Y, Math.round(g.H * (fit.horizon ?? HORIZON_SHARE)) - SKY_BELOW_ART_TOP),
  );
  const groupW = a.right + gap + CORNER.w - a.left;
  const x =
    mode === 'beside'
      ? g.cx - Math.floor(groupW / 2) - a.left
      : g.cx - Math.floor((a.left + a.right) / 2);
  let at: { x: number; y: number } | null = null;
  if (mode === 'beside') {
    at = { x: x + a.right + gap, y: y + (a.levelFeet ?? a.frontFeet) - CORNER.feet };
  } else if (mode === 'below') {
    at = { x: g.cx - Math.floor(CORNER.w / 2), y: Math.max(cornerY, y + underArea + GAP_BELOW) };
  }
  const ring = { left: x + a.left, right: x + a.right };
  return {
    mode,
    box: { x, y, ...a.art },
    horizon: y + SKY_BELOW_ART_TOP,
    corner: at,
    extent: {
      left: Math.min(ring.left, at?.x ?? Number.POSITIVE_INFINITY),
      right: Math.max(ring.right, at === null ? Number.NEGATIVE_INFINITY : at.x + CORNER.w),
    },
    ring,
  };
}
