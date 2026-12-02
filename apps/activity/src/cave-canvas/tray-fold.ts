/**
 * A taste variation (the 2026-12-01 valley decision "Taste variations for the place canvases"): on a short portrait phone the seven rows
 * of the Cave's map do not fit above the creature tray (a 360 x 640 phone leaves about 440 px for the arch and the map, which need about
 * 560). One constant, off in production with the valley switches, for Misa to pick from pictures.
 *
 * - `a`: the tray as it is, always open under the scene (the map is dragged up and down where it does not fit).
 * - `b`: before a run, where the map does not fit, the tray folds to a handle ("Your creatures") until tapped; the height it frees goes to
 *   the map. A tap on the handle, or a drag started on it, opens the tray over the foot of the scene (`FoldedTray`, `valley/Tray.tsx`);
 *   a creature is dragged to the cave mouth from there as always.
 *
 * Default `a`.
 */
import { useCallback, useEffect, useState } from 'preact/hooks';
import { caveFits, type CavePlanInput } from './map-layout';

export type TrayFold = 'a' | 'b';

export const CAVE_TRAY_FOLD: TrayFold = 'a';

/** The open tray's height (px): one row, 84 px of creature and the tray's own 12 px of padding (`.vy-tray-scroll`). */
export const TRAY_H = 96;

/** The folded tray's handle height (px, `.vy-tray-handle`). */
export const HANDLE_H = 28;

/** What folding the tray gives back to the scene (px). */
export const TRAY_GIVE = TRAY_H - HANDLE_H;

/**
 * Whether the tray should fold for this field. `field` is the room the scene leaves with the tray OPEN (when it is folded the scene
 * subtracts what folding gave, so this does not flip back and forth). Only a portrait window folds: a landscape one turns the map across
 * instead (`planCave`). Nothing folds before the scene has been measured.
 */
export function needsFold(fold: TrayFold, p: CavePlanInput): boolean {
  if (fold === 'a') return false;
  if (p.field.width <= 0 || p.field.height <= 0 || p.field.width > p.field.height) return false;
  // Nothing folds while a layout fits with the tray open; the trimmed one is the day's map only (an Undercroft is dragged anyway).
  const trimmed = p.undercroft.length === 0 && caveFits('trimmed', p);
  return !caveFits('down', p) && !caveFits('compact', p) && !trimmed;
}

/**
 * The folded tray's open state. It folds again by itself when a drawer opens (`drawerOpen`) and on `close()` (a drop onto the mouth); the
 * handle opens and closes it (`setOpen`), and Escape is `FoldedTray`'s own.
 */
export function useTrayOpen(drawerOpen: boolean): {
  open: boolean;
  setOpen: (open: boolean) => void;
  close: () => void;
} {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (drawerOpen) setOpen(false);
  }, [drawerOpen]);
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  return { open, setOpen, close };
}
