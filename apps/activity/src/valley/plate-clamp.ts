/**
 * A target's plate kept inside a box (`CanvasTarget` `plateClamp`): for a scene that pans, where a target can be partly off screen and
 * its plate would be cut ("Workbenc"). Pure geometry in scene pixels, no measuring: the plate is as wide as `plateWidth` says (an
 * estimate that is never narrower than the drawn plate, which `PLATE_MAX_CSS` caps) and `PLATE_ROW_PX` tall. The same cue as the
 * housing session's `nudgePlates` (which measures the DOM); this one needs no layout, so it runs at render time and in tests.
 */
import { PLATE_ROW_PX, plateWidth } from './place-plates';

/** A box in scene pixels. */
export interface ClampBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What a plate needs to be placed: its middle and top (scene px), its width and height (scene px). */
export interface PlateExtent {
  /** The plate's middle, left to right. */
  mid: number;
  /** The plate's top edge. */
  top: number;
  w: number;
  h: number;
}

/** Spare room kept between a clamped plate and the box edge, in scene pixels. */
const MARGIN = 1;

/** How far (scene px) a plate must move sideways to sit inside `box` with a margin, and whether it fits there at all. */
export function clampPlate(plate: PlateExtent, box: ClampBox): { dx: number; hidden: boolean } {
  const left = plate.mid - plate.w / 2;
  const right = plate.mid + plate.w / 2;
  const fitsAcross = plate.w <= box.w - 2 * MARGIN;
  const fitsDown = plate.top >= box.y && plate.top + plate.h <= box.y + box.h;
  if (!fitsAcross || !fitsDown) return { dx: 0, hidden: true };
  if (left < box.x + MARGIN) return { dx: box.x + MARGIN - left, hidden: false };
  if (right > box.x + box.w - MARGIN) return { dx: box.x + box.w - MARGIN - right, hidden: false };
  return { dx: 0, hidden: false };
}

/** The extent of a target's plate: `target` is its box; `text` the plate's words; `at` and `dx` as `CanvasTarget`'s `plateAt` and `plateX`. */
export function plateExtentOf(
  target: ClampBox,
  text: string,
  s: number,
  at: number,
  dx: number,
  extraChars = 0,
): PlateExtent {
  return {
    mid: target.x + target.w / 2 + dx,
    top: target.y + at,
    w: plateWidth(text + 'x'.repeat(extraChars), s),
    h: Math.ceil(PLATE_ROW_PX / s),
  };
}
