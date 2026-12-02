/**
 * The raid scene fits its window and never scrolls (`docs/design/ux-patterns.md`, "A place is a canvas"). The fit is pure arithmetic here
 * (`fitTiles`, tested) and a small measuring hook (`useFitScene`) that sets the seat's width and height (`--tile-w`, `--tile-h`, the lane
 * grid's own variables, `lane-grid.css`) on the placing board and the playing stage alike.
 *
 * The order of giving way: the seats get narrower first (to 44 px, the touch target), then shorter (to 74 px, the stage's own height),
 * then the boss's picture drops to whole scale 2. Only a board with more lanes than fit at 44 px pans sideways (`PanHint`). If even that
 * does not fit (`isTight`) the scene tries the layouts in turn (`chooseLayout`: the vertical gaps tightened, then in a landscape window the
 * boss beside the board), and only when none fits does it scroll as a last resort (`data-tight`): rows are never silently clipped.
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
/**
 * The Knack's name takes up to two lines (24 px) under the picture, the species and the level: it fits in the seat the CSS gives (108 px,
 * `raid-board.css`) and in no seat the fit has cut. A seat shorter than this does not draw it (`data-knack='off'`, `raid-canvas.css`)
 * rather than cut it in half; the popover and the page have the Knack.
 */
export const KNACK_MIN_H = 108;
/** A stage state's seat carries the creature's HP line (`slot-carried`, 14 px with its gap) under the Knack: the Knack needs this much more. */
export const CARRIED_HP_H = 14;
/** The boss's sprite is 24 px; its height in the scene is 24 px per whole scale. */
export const BOSS_PX = 24;
/** A scene at least this wide (px) may put the boss beside the board when stacking does not fit (`wide`): a landscape pop-out. */
export const WIDE_MIN = 576;
/** The boss column's width beside the board (`raid-canvas.css`, 14 rem). */
export const WIDE_BOSS_COL = 224;

/**
 * How big the fight is drawn (RC04, a taste call that is Misa's, audit 2026-12-01): `A`, as it was (the boss and the seats at their
 * phone size, however much room the window leaves); `B`, the boss and the seats grow in whole-pixel steps (`growStep`) while the room
 * lasts, and the fight stands in the middle of the scene; `C`, B and a floor under the Arena (the Cave's floor tile, recoloured). One switch
 * for the raid's scene and the Cave's fight.
 */
export type FightScale = 'A' | 'B' | 'C';
export const FIGHT_SCALE = 'A' as FightScale;

/**
 * The most steps the fight grows. Each step is one more sprite scale for the boss (24 px); every second step is also one more for the seats
 * (`seatGrow`: 16 px of sprite and box), so the boss stays clearly larger than a seat and a step is small enough to use the room left.
 */
export const GROW_MAX = 8;

/** The boss's picture scale at a growth step. */
export const grownBossScale = (scale: number, grow: number): number => scale + grow;

/** The steps the seats have grown at a growth step: one for every two (`RaidBoard`'s `grow`). */
export const seatGrow = (grow: number): number => Math.floor(grow / 2);

/**
 * The next growth step. The fight grows one step while what it has fits at the current one (`fits`) and the step above is not known not to
 * fit (`ceiling`); it goes back one step, and learns the ceiling, when it does not fit. Pure: `useGrow` measures and applies it.
 */
export function growStep(
  now: { grow: number; ceiling: number },
  fits: boolean,
  max = GROW_MAX,
): { grow: number; ceiling: number } {
  if (!fits && now.grow > 0) return { grow: now.grow - 1, ceiling: now.grow - 1 };
  if (fits && now.grow < Math.min(max, now.ceiling))
    return { grow: now.grow + 1, ceiling: now.ceiling };
  return now;
}

/**
 * Whether a stage box (the Cave's `.rc-stage`) holds everything it draws at the current step: nothing taller than the box, no seat wider
 * or taller than its box, and the strip of seats not wider than its own box. The raid's scene has the fit's own `data-squeezed` instead.
 */
export function stageFits(stage: HTMLElement): boolean {
  if (stage.scrollHeight > stage.clientHeight + 1) return false;
  const strip = stage.querySelector<HTMLElement>('.party-strip');
  if (strip !== null && strip.scrollWidth > strip.clientWidth + 1) return false;
  for (const seat of stage.querySelectorAll<HTMLElement>('.board-row .party-slot:not(.empty)')) {
    if (seat.scrollHeight > seat.clientHeight + 1 || seat.scrollWidth > seat.clientWidth + 1)
      return false;
  }
  return true;
}

/**
 * Moves the growth step of a scene (`FightScale` B and C; A never grows): the caller holds `grow` (it draws with it) and `fits` measures the scene as drawn at the current step. It is
 * measured after each render and when the scene's size changes (the ceiling is then forgotten); a drawer opening does not change the
 * scene's size, so nothing rescales then. The step changes before the browser paints.
 */
export function useGrow(
  scene: RefObject<HTMLElement | null>,
  on: boolean,
  fits: (scene: HTMLElement) => boolean,
  key: string,
  grow: number,
  setGrow: (grow: number) => void,
): () => void {
  const ceiling = useRef(GROW_MAX);
  const size = useRef('');
  const latest = useRef<() => void>(() => undefined);
  latest.current = () => {
    const el = scene.current;
    if (el === null || !on) return;
    const next = growStep({ grow, ceiling: ceiling.current }, fits(el));
    ceiling.current = next.ceiling;
    if (next.grow !== grow) setGrow(next.grow);
  };
  useLayoutEffect(() => {
    const el = scene.current;
    if (el === null || !on) return;
    const now = `${String(el.clientWidth)}x${String(el.clientHeight)}/${key}`;
    if (now !== size.current) {
      size.current = now;
      ceiling.current = GROW_MAX;
    }
    latest.current();
  });
  useLayoutEffect(() => {
    const el = scene.current;
    if (el === null || !on || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const resize = new ResizeObserver(() => {
      const now = `${String(el.clientWidth)}x${String(el.clientHeight)}`;
      if (!size.current.startsWith(`${now}/`)) ceiling.current = GROW_MAX;
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        latest.current();
      });
    });
    resize.observe(el);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [on]);
  return () => {
    latest.current();
  };
}

/**
 * How the scene is laid out. `stacked` is the usual one: the boss over the board, centred. `compact` is the same with the vertical gaps
 * tightened. `wide` puts the boss and its plates in a column beside the board, so the board has the scene's whole height.
 */
export type Layout = 'stacked' | 'compact' | 'wide';

/**
 * The first layout, in the order stacked, compact, wide, in which the content is not tight (`tight(layout)`); when none is, the last one
 * allowed (the one that scrolls least is the one that gave the most). `canWide` says the scene is a landscape one.
 */
export function chooseLayout(canWide: boolean, tight: (layout: Layout) => boolean): Layout {
  const order: Layout[] = canWide ? ['stacked', 'compact', 'wide'] : ['stacked', 'compact'];
  for (const layout of order) if (!tight(layout)) return layout;
  return order[order.length - 1] ?? 'stacked';
}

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

/** Whether a seat `tileH` tall has room for its Knack line; `carried` says the seat also has the HP line (between and after stages). */
export function showsKnack(tileH: number, carried = false): boolean {
  return tileH >= KNACK_MIN_H + (carried ? CARRIED_HP_H : 0);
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

/**
 * Whether the content still does not fit when the seats are as short as they go and the boss is already as small as it goes (`fit` is
 * the fit for the excess left once the boss gave what it could). Then the scene scrolls, the last resort, and no row is clipped.
 */
export function isTight(fit: Fit): boolean {
  return fit.short > 0;
}

/** Whether a seat of the scene holds more than it shows (its content is taller than its box, which clips it). */
function seatsCut(scene: HTMLElement): boolean {
  for (const seat of scene.querySelectorAll<HTMLElement>('.board-row .party-slot:not(.empty)')) {
    if (seat.scrollHeight > seat.clientHeight + 1) return true;
  }
  return false;
}

const px = (el: Element, name: 'paddingLeft' | 'paddingRight'): number =>
  Number.parseFloat(getComputedStyle(el)[name]) || 0;

/**
 * Sizes the seats of the scene to its room. `small` says whether the boss is drawn at the smallest scale now and `setSmall` changes it;
 * `bossGrow` is how many px taller the boss is at its bigger scale; `stageOn` says a stage is playing. It measures only when the scene's
 * size changes, when the lane count, the row count, `stageOn` or `small` changes, or when the boss or stage head changes height (a
 * stage's status line coming and going): never on the fight's floats and effects. Where nothing is measurable (a test without layout)
 * it does nothing.
 */
export function useFitScene(
  scene: RefObject<HTMLElement | null>,
  small: boolean,
  setSmall: (small: boolean) => void,
  bossGrow: number,
  stageOn: boolean,
  grow = 0,
  after?: () => void,
): void {
  const latest = useRef<() => void>(() => undefined);
  latest.current = () => {
    const el = scene.current;
    if (el === null) return;
    const run = (layout: Layout): { needSmall: boolean; tight: boolean } | null => {
      const grids = [
        ...el.querySelectorAll<HTMLElement>('.raid-board'),
        ...el.querySelectorAll<HTMLElement>('.stage-grid'),
      ].filter((grid) => !grid.classList.contains('single'));
      for (const grid of grids) {
        grid.style.removeProperty('--tile-w');
        grid.style.removeProperty('--tile-h');
      }
      el.removeAttribute('data-tight');
      el.removeAttribute('data-squeezed');
      el.removeAttribute('data-knack');
      if (layout === 'stacked') el.removeAttribute('data-layout');
      else el.setAttribute('data-layout', layout);
      const rowEls = el.querySelectorAll('.board-row');
      const first = rowEls[0]?.firstElementChild;
      if (first === null || first === undefined || !(first instanceof HTMLElement)) return null;
      const tileW = first.offsetWidth;
      const tileH = first.offsetHeight;
      if (!(tileW > 0) || !(tileH > 0)) return null;
      const labels = el.querySelector<HTMLElement>('.board-labels');
      const labelW =
        labels === null || labels.offsetWidth === 0 ? 0 : labels.offsetWidth + TILE_GAP;
      const width =
        el.clientWidth -
        px(el, 'paddingLeft') -
        px(el, 'paddingRight') -
        labelW -
        (layout === 'wide' ? WIDE_BOSS_COL : 0);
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
      // `useGrow` reads this: whatever the fit had to cut (a seat's width or height, the boss) says the fight is as big as the room allows.
      if (used.tileW < tileW || used.tileH < tileH || needSmall || isTight(used))
        el.setAttribute('data-squeezed', '');
      if (showsKnack(used.tileH, el.querySelector('.slot-carried') !== null))
        el.removeAttribute('data-knack');
      else el.setAttribute('data-knack', 'off');
      for (const grid of grids) {
        grid.style.setProperty('--tile-w', `${String(used.tileW)}px`);
        grid.style.setProperty('--tile-h', `${String(used.tileH)}px`);
      }
      // The arithmetic above is for the usual seat; a seat whose Knack wraps to two lines, or that carries an HP line, can need more. If any
      // seat's content is taller than the seat (so the box would cut it), no seat draws its Knack: the rule is the same for all.
      if (!el.hasAttribute('data-knack') && seatsCut(el)) el.setAttribute('data-knack', 'off');
      return { needSmall, tight: isTight(used) };
    };
    const canWide = el.clientWidth >= WIDE_MIN;
    const layout = chooseLayout(canWide, (l) => run(l)?.tight ?? false);
    // Run the chosen layout last, so its seat sizes and attributes are the ones left in place.
    const final = run(layout);
    if (final === null) return;
    if (final.tight) el.setAttribute('data-tight', '');
    if (final.needSmall !== small) setSmall(final.needSmall);
    after?.();
  };
  // After a render: only when the shape of the board, the stage or the boss's scale changed.
  const last = useRef('');
  useLayoutEffect(() => {
    const el = scene.current;
    if (el === null) return;
    const lanes = el.querySelectorAll('.board-lane').length;
    const shape = `${String(el.querySelectorAll('.board-row').length)}/${String(lanes)}/${String(stageOn)}/${String(small)}/${String(grow)}`;
    if (shape === last.current) return;
    last.current = shape;
    latest.current();
  });
  // When the scene's size changes, or the boss or stage head changes height (the stage's status lines).
  useLayoutEffect(() => {
    const el = scene.current;
    if (el === null || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const again = (): void => {
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        latest.current();
      });
    };
    // A font that arrives late can wrap a Knack: measure again once the fonts are in (`document.fonts` is missing in a test DOM).
    let gone = false;
    if (typeof document !== 'undefined' && document.fonts !== undefined) {
      void document.fonts.ready.then(() => {
        if (!gone) again();
      });
    }
    const resize = new ResizeObserver(again);
    resize.observe(el);
    for (const head of [el.querySelector('.stage-boss'), el.querySelector('.rc-boss')]) {
      if (head !== null) resize.observe(head);
    }
    return () => {
      gone = true;
      if (frame !== 0) cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [stageOn]);
}
