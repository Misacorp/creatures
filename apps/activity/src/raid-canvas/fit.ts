/**
 * The raid scene fits its window and never scrolls (`docs/design/ux-patterns.md`, "A place is a canvas"). The fit is pure arithmetic here
 * (`fitTiles`, tested) and a small measuring hook (`useFitScene`) that sets the seat's width and height (`--tile-w`, `--tile-h`, the lane
 * grid's own variables, `lane-grid.css`) on the placing board and the playing stage alike.
 *
 * The order of giving way: the seats get narrower first (to 44 px, the touch target), then shorter (to 74 px, the stage's own height),
 * then the boss's picture drops to whole scale 2. Only a board with more lanes than fit at 44 px pans sideways (`PanHint`).
 */
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

/** The gap between two seats, and the room each side of the strip for a selected seat's ring (`lane-grid.css`). */
export const TILE_GAP = 4;
export const BOARD_PAD = 12;
/** A seat is never narrower than a touch target. */
export const MIN_TILE_W = 44;
/** A seat is never shorter than the stage's own (`stage-grid.css`, 4.625 rem): role, name, Knack and the HP line still fit. */
export const MIN_TILE_H = 74;
/** The boss's sprite is 24 px; its height in the scene is 24 px per whole scale. */
export const BOSS_PX = 24;

export interface FitInput {
  /** The seat's size without any fitting (what the CSS gives it), in px. */
  tileW: number;
  tileH: number;
  rows: number;
  lanes: number;
  /** The room for the strip of seats across, in px. */
  width: number;
  /** How far the scene's content is taller than the scene, in px (0 or less: it fits). */
  excess: number;
}

export interface Fit {
  tileW: number;
  tileH: number;
  /** More lanes than fit at the smallest seat: the board pans sideways. */
  pans: boolean;
  /** Height still missing when the seats are as short as they go (the boss must give it); 0 when it fits. */
  short: number;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** The widest seat that puts `lanes` across `width` (no narrower than `MIN_TILE_W`, no wider than `tileW`), as whole pixels. */
export function fitTileWidth(width: number, lanes: number, tileW: number): number {
  if (lanes <= 0) return tileW;
  const room = Math.floor((width - BOARD_PAD - (lanes - 1) * TILE_GAP) / lanes);
  return clamp(room, Math.min(MIN_TILE_W, tileW), tileW);
}

/** The most lanes that fit across `width` at the smallest seat. */
export function lanesThatFit(width: number): number {
  return Math.max(1, Math.floor((width - BOARD_PAD + TILE_GAP) / (MIN_TILE_W + TILE_GAP)));
}

export function fitTiles(i: FitInput): Fit {
  const tileW = fitTileWidth(i.width, i.lanes, i.tileW);
  const cut = i.rows > 0 ? Math.ceil(Math.max(0, i.excess) / i.rows) : 0;
  const tileH = clamp(i.tileH - cut, Math.min(MIN_TILE_H, i.tileH), i.tileH);
  return {
    tileW,
    tileH,
    pans: i.lanes > lanesThatFit(i.width),
    short: Math.max(0, i.excess - i.rows * (i.tileH - tileH)),
  };
}

const px = (el: Element, name: 'paddingLeft' | 'paddingRight'): number =>
  Number.parseFloat(getComputedStyle(el)[name]) || 0;

/**
 * Sizes the seats of the scene to its room. `small` says whether the boss is drawn at the smallest scale now and `setSmall` changes it;
 * `bossGrow` is how many px taller the boss is at its bigger scale. Measured after every render and whenever the scene or what is in it
 * changes (a stage's lines come and go). Where nothing is measurable (a test without layout) it does nothing.
 */
export function useFitScene(
  scene: RefObject<HTMLElement | null>,
  small: boolean,
  setSmall: (small: boolean) => void,
  bossGrow: number,
): void {
  const latest = useRef<() => void>(() => undefined);
  latest.current = () => {
    const el = scene.current;
    if (el === null) return;
    const grids = [
      ...el.querySelectorAll<HTMLElement>('.raid-board'),
      ...el.querySelectorAll<HTMLElement>('.stage-grid'),
    ].filter((grid) => !grid.classList.contains('single'));
    for (const grid of grids) {
      grid.style.removeProperty('--tile-w');
      grid.style.removeProperty('--tile-h');
    }
    const rowEls = el.querySelectorAll('.board-row');
    const first = rowEls[0]?.firstElementChild;
    if (first === null || first === undefined || !(first instanceof HTMLElement)) return;
    const tileW = first.offsetWidth;
    const tileH = first.offsetHeight;
    if (!(tileW > 0) || !(tileH > 0)) return;
    const labels = el.querySelector<HTMLElement>('.board-labels');
    const labelW = labels === null || labels.offsetWidth === 0 ? 0 : labels.offsetWidth + TILE_GAP;
    const width = el.clientWidth - px(el, 'paddingLeft') - px(el, 'paddingRight') - labelW;
    // What the content would need with the boss at its bigger scale.
    const excess = el.scrollHeight - el.clientHeight + (small ? bossGrow : 0);
    const input = {
      tileW,
      tileH,
      rows: rowEls.length,
      lanes: rowEls[0]?.children.length ?? 0,
      width,
    };
    const needSmall = bossGrow > 0 && fitTiles({ ...input, excess }).short > 0;
    const used = fitTiles({ ...input, excess: excess - (needSmall ? bossGrow : 0) });
    for (const grid of grids) {
      grid.style.setProperty('--tile-w', `${String(used.tileW)}px`);
      grid.style.setProperty('--tile-h', `${String(used.tileH)}px`);
    }
    if (needSmall !== small) setSmall(needSmall);
  };
  // After every render: what is in the scene may have changed.
  useLayoutEffect(() => {
    latest.current();
  });
  // And when the scene's size or its content changes by itself (a window turned, a stage's lines coming and going).
  useLayoutEffect(() => {
    const el = scene.current;
    if (
      el === null ||
      typeof ResizeObserver === 'undefined' ||
      typeof MutationObserver === 'undefined'
    ) {
      return undefined;
    }
    let frame = 0;
    const again = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        latest.current();
      });
    };
    const resize = new ResizeObserver(again);
    resize.observe(el);
    const mutations = new MutationObserver(again);
    mutations.observe(el, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
    };
  }, []);
}
