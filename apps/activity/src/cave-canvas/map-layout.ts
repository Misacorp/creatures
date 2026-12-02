/**
 * Which way the Cave's map is drawn, chosen from the room the window leaves (a place never scrolls, so the map is laid out to fit before it
 * is ever dragged). Pure; the scene measures and calls `planCave`.
 *
 * - `down`: today's map. The entrance and the arch at the top, the floor boss at the bottom, seven rows down.
 * - `compact`: the same, as tight as the 44 px room allows (the rows closer, the arch half its size).
 * - `across`: for a short landscape window. The entrance and the arch at the left, the floor boss at the right, the rooms of a floor stacked
 *   in that floor's column. Seven rows are 530 px tall, seven columns 550 px wide, and a pop-out (800 x 480) has the width.
 *
 * The order is the raid's (`raid-canvas/fit.ts`, `chooseLayout`): the first that fits wins; when none does the last one allowed (the one
 * that gives the most) scrolls as a last resort.
 */
import type { MapLayoutOptions, Orientation } from '../dungeon-map';
import { stackLayout } from '../dungeon-map';
import type { DungeonMapView } from '../dungeon-types';
import { caveSize } from './cave-art';
import { PLATE_ROOM, ROOM_SHARE, SHEET_TOP, mapSize, type MapSizeOptions } from './map-size';

export type CaveLayout = 'down' | 'compact' | 'across';

/**
 * The first layout, in the order down, compact, across, that fits; the last one allowed when none does. `canAcross`: a short landscape
 * window. `wide`: a desktop window, which has no use for the compact map (its rooms already stand further apart).
 */
export function chooseCaveLayout(
  canAcross: boolean,
  wide: boolean,
  fits: (layout: CaveLayout) => boolean,
): CaveLayout {
  const order: CaveLayout[] = canAcross
    ? ['down', 'compact', 'across']
    : wide
      ? ['down']
      : ['down', 'compact'];
  for (const layout of order) if (fits(layout)) return layout;
  return order[order.length - 1] ?? 'down';
}

/** Which way the map runs in a layout. */
export const orientationOf = (layout: CaveLayout): Orientation =>
  layout === 'across' ? 'across' : 'down';

/** The rows of the compact map: a 46 unit room, its 2 unit gap and its 23 px name plate (the pitch below which a plate would touch the next room). */
export const COMPACT_GAP = 71;
/** The room before the first row and after the boss in the compact map (units): the entrance arrows above the first row, the boss's plate under the last. */
export const COMPACT_PADDING = 38;

/** How the map's coordinate space is laid out in a layout (`wide`: a desktop window, where the rooms sit further apart). */
export function layoutOptions(layout: CaveLayout, wide: boolean): MapLayoutOptions {
  switch (layout) {
    case 'compact':
      return { floorGap: COMPACT_GAP, padding: COMPACT_PADDING, width: 320 };
    case 'across':
      return { orientation: 'across' };
    case 'down':
      return { width: wide ? 520 : 320 };
  }
}

/** The arch's whole-number scale: the art's own two, half of it in the compact layout (the across layout has the width for the whole arch). */
export const mouthScaleOf = (layout: CaveLayout): 1 | 2 => (layout === 'compact' ? 1 : 2);

/** The room under the arch's art for the Enter plate and the gap (px, `.cave-mouth`'s `1.75rem`) and its top margin. */
const MOUTH_FOOT = 28;
const MOUTH_TOP = 4;

/** The arch's footprint in a layout, CSS px. */
export function mouthBox(layout: CaveLayout): { width: number; height: number } {
  const art = caveSize('cave-mouth');
  const scale = mouthScaleOf(layout);
  return { width: art.width * scale, height: art.height * scale + MOUTH_FOOT + MOUTH_TOP };
}

/** The gap between the arch and the first column when the map runs across (px). */
export const MOUTH_BESIDE_GAP = 8;

export interface CavePlanInput {
  /** The room the scene leaves for the arch and the map together (CSS px). */
  field: { width: number; height: number };
  map: DungeonMapView;
  undercroft: readonly DungeonMapView[];
  /** A desktop window (the down map's coordinate space is wider). */
  wide: boolean;
  /** The arch stands before the map (a team to place or at the entrance). */
  mouth: boolean;
}

/** The room the map has in a layout: the field less the arch, and the sheet's own padding (what `MapBox` measures). */
export function mapBoxIn(
  layout: CaveLayout,
  field: { width: number; height: number },
  mouth: boolean,
): { width: number; height: number } {
  const arch = mouth ? mouthBox(layout) : { width: 0, height: 0 };
  return layout === 'across'
    ? {
        width: field.width - (mouth ? arch.width + MOUTH_BESIDE_GAP : 0),
        height: field.height - PLATE_ROOM - SHEET_TOP,
      }
    : { width: field.width, height: field.height - arch.height - PLATE_ROOM - SHEET_TOP };
}

/** How `mapSize` reads a layout: a map keeps its rooms at 44 px before it is dragged. */
export function sizeOptions(layout: CaveLayout): MapSizeOptions {
  return { share: ROOM_SHARE, across: layout === 'across', floor: layout === 'compact' };
}

/** Whether the whole map fits the field in a layout, with no dragging. */
export function caveFits(layout: CaveLayout, p: CavePlanInput): boolean {
  const laid = stackLayout(p.map, p.undercroft, layoutOptions(layout, p.wide));
  const box = mapBoxIn(layout, p.field, p.mouth);
  if (box.width <= 0 || box.height <= 0) return false;
  return !mapSize(box, laid, p.undercroft.length > 0, sizeOptions(layout)).tall;
}

/** A landscape field shorter than this (px) cannot hold seven rows of 44 px rooms and their plates, with or without the arch: it may turn the map across. */
export const SHORT_FIELD = 560;

/** The layout for a field: `across` only in a short landscape one. */
export function planCave(p: CavePlanInput): CaveLayout {
  const canAcross = p.field.width > p.field.height && p.field.height < SHORT_FIELD;
  return chooseCaveLayout(canAcross, p.wide, (layout) => caveFits(layout, p));
}
