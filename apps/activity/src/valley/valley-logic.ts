/**
 * The valley's pure rules: how the map fits a window (its scale, the margins of more world around it, where a
 * phone starts), which places are out of view (the edge chips), the wandering of idle creatures and a place's
 * spoken name. No DOM, no clock, no randomness but a seeded generator handed in.
 */
import { int, type Rng } from '@creatures/game';
import { PLACES, TILE, VALLEY_SIZE, placeOf, type PlaceId, type Rect } from './valley-art';

/** A place's spoken name: the place and what it is ("Forge, Workshop"). */
export function placeLabel(id: PlaceId): string {
  const place = placeOf(id);
  return `${place.name}, ${place.what}`;
}

// --- Fitting the window ---

/** The valley's pixel scale: 2 on every screen (a phone sees its full height and pans sideways). */
export const VALLEY_SCALE = 2;

/**
 * How a phone's valley map shows the places it cannot fit, a taste call that is Misa's (audit, 2026-11-30, VL05): `A`, the scale stays 2
 * and the pan stops where no place is cut by an edge or the tray (`settledPan`); `B`, a phone's map is drawn at scale 1 (whole pixels
 * still) so more of the valley fits, and it pans as it did. One switch; a desktop is the same either way.
 */
export type ValleyPan = 'A' | 'B';
export const VALLEY_PAN: ValleyPan = 'A';

/** The scale of a window `width` wide: a window under `DESKTOP_MIN` gets 1 in variant `B`, else `VALLEY_SCALE`. */
export function valleyScaleFor(width: number, pan: ValleyPan = VALLEY_PAN): number {
  return pan === 'B' && width < DESKTOP_MIN ? 1 : VALLEY_SCALE;
}

export interface Fit {
  scale: number;
  /** Extra tiles of world drawn on each side, so a big window shows more valley, not a dark bar. */
  margin: { left: number; top: number; right: number; bottom: number };
  /** Where the drawing's top-left sits in the window (CSS px; negative when it overhangs). */
  left: number;
  top: number;
  /** True when the valley is wider than the window and a phone must pan it sideways (a desktop crops the grass instead). */
  pans: boolean;
  /** True when the valley is taller than the window: the map scrolls (and a mouse drags it) up and down, from `startScrollY`. */
  panY: boolean;
}

/** From this width (CSS px, 60 rem) the game is the whole window and the valley does not pan if its places fit. */
export const DESKTOP_MIN = 960;

/** Valley pixels beside the outermost places kept in view on a desktop: a place's bubble and name plate. */
const PLACES_SLACK = 12;

/** The valley pixels from the west edge of the westmost place to the east edge of the eastmost, with a little room. */
export function placesSpan(): { from: number; to: number } {
  const from = Math.min(...PLACES.map((p) => p.rect.x));
  const to = Math.max(...PLACES.map((p) => p.rect.x + p.rect.width));
  return {
    from: Math.max(0, from - PLACES_SLACK),
    to: Math.min(VALLEY_SIZE.width, to + PLACES_SLACK),
  };
}

/**
 * Whether a desktop window shows every place without panning: the window is at least `DESKTOP_MIN` wide and the
 * span of the places fits it, though the whole drawing may not (its grass edges are cropped, evenly).
 */
export function desktopFits(width: number, scale = VALLEY_SCALE): boolean {
  const span = placesSpan();
  return width >= DESKTOP_MIN && (span.to - span.from) * scale <= width;
}

/** How the valley fits a window of `width` x `height` CSS px. */
export function fitValley(width: number, height: number, scale = VALLEY_SCALE): Fit {
  const tile = TILE * scale;
  const vw = VALLEY_SIZE.width * scale;
  const vh = VALLEY_SIZE.height * scale;
  const pans = vw > width && !desktopFits(width, scale);
  const side = pans ? 0 : Math.max(0, Math.ceil((width - vw) / 2 / tile));
  const updown = Math.max(0, Math.ceil((height - vh) / 2 / tile));
  // Centre the valley itself (not the drawing): the drawing overhangs by its margins.
  // A desktop narrower than the drawing centres the places and crops the grass at both edges.
  const span = placesSpan();
  const cropped = Math.min(
    0,
    Math.max(width - vw, Math.round((width - (span.from + span.to) * scale) / 2)),
  );
  const left = pans ? 0 : vw > width ? cropped : Math.floor((width - vw) / 2) - side * tile;
  // A window shorter than the valley (a phone, with the tray under it) loses the top sky row and the
  // south's grass, never a building: the valley starts one sky row up and is cut at the bottom.
  // (It scrolls now: the drawing starts at the top and `startScrollY` brings the first sky row out of view, so the rest is a drag away.)
  const panY = height < vh;
  const top = panY ? 0 : Math.floor((height - vh) / 2) - updown * tile;
  return {
    scale,
    margin: { left: side, top: updown, right: side, bottom: updown },
    left,
    top,
    pans,
    panY,
  };
}

/** The furthest the map scrolls down (CSS px) in a window `height` high. */
export function maxScrollY(height: number, scale = VALLEY_SCALE): number {
  return Math.max(0, VALLEY_SIZE.height * scale - height);
}

/** Where a window shorter than the valley starts: one sky row scrolled off, so the places are in view and the rest of the grass is below. */
export function startScrollY(height: number, scale = VALLEY_SCALE): number {
  return Math.min(maxScrollY(height, scale), TILE * scale);
}

/** The furthest a panning valley scrolls (CSS px). */
export function maxScroll(width: number, scale = VALLEY_SCALE): number {
  return Math.max(0, VALLEY_SIZE.width * scale - width);
}

/** The scroll that centres the valley-pixel span `[from, to]` in a window `width` wide, clamped. */
export function scrollToSpan(
  from: number,
  to: number,
  width: number,
  scale = VALLEY_SCALE,
): number {
  const centre = ((from + to) / 2) * scale;
  return Math.round(Math.min(maxScroll(width, scale), Math.max(0, centre - width / 2)));
}

/** Where a phone starts: the house, the paddock and the forge in view (the middle third). */
export function startScroll(width: number, scale = VALLEY_SCALE): number {
  const house = placeOf('house').rect;
  const forge = placeOf('forge').rect;
  return scrollToSpan(house.x, forge.x + forge.width, width, scale);
}

/** The scroll that centres a place. */
export function scrollToPlace(id: PlaceId, width: number, scale = VALLEY_SCALE): number {
  const r = placeOf(id).rect;
  return scrollToSpan(r.x, r.x + r.width, width, scale);
}

export interface EdgeArrow {
  place: PlaceId;
  side: 'left' | 'right';
  /** The target's middle height, in valley pixels (the arrow sits at it). */
  y: number;
}

/**
 * The edge arrows of a panning valley: one per place in `wanted` whose middle is out of the window, on that
 * side, in the order given (the needs' order). Nothing when the valley does not pan.
 */
export function edgeArrows(
  wanted: readonly PlaceId[],
  scrollLeft: number,
  width: number,
  scale = VALLEY_SCALE,
): EdgeArrow[] {
  if (maxScroll(width, scale) === 0) return [];
  const out: EdgeArrow[] = [];
  for (const id of wanted) {
    const r = placeOf(id).rect;
    const mid = (r.x + r.width / 2) * scale;
    const y = r.y + r.height / 2;
    if (mid < scrollLeft) out.push({ place: id, side: 'left', y });
    else if (mid > scrollLeft + width) out.push({ place: id, side: 'right', y });
  }
  return out;
}

/**
 * The heights (valley pixels) of a side's edge tabs: each at its place's middle, moved down where it would
 * overlap the one above (`gap` valley pixels apart at least), in the order of their heights.
 */
export function stackTabs(arrows: readonly EdgeArrow[], gap: number): Map<PlaceId, number> {
  const out = new Map<PlaceId, number>();
  for (const side of ['left', 'right'] as const) {
    let last = -Infinity;
    for (const a of [...arrows].filter((x) => x.side === side).sort((p, q) => p.y - q.y)) {
      const y = Math.max(a.y, last + gap);
      out.set(a.place, y);
      last = y;
    }
  }
  return out;
}

/**
 * An edge chip's tap target in CSS px: at least 44 x 44 (the drawn flag, with the place's glyph and, when it needs
 * you, a "!", is smaller inside it; no name, its label says it). Chips are stacked a target apart.
 */
export const EDGE_CHIP = { width: 58, height: 44 } as const;

/** Valley pixels above a place's rectangle its speech bubble takes, and below it its name plate. */
const BUBBLE_ABOVE = 26;
const PLATE_BELOW = 8;

/**
 * Where the edge chips sit (the middle of each, in valley pixels): the nearest height to its place's own that
 * clears every place showing under the chip's column of the screen (its rectangle, its bubble and its plate)
 * and the chips already set on that side. A chip never covers a place: a place already showing in the column
 * (a corner of it in view) has no chip, since it can be tapped itself, and when no height is free the chip
 * is left out (the Places list has every place). Places that need you are placed first.
 */
export function freeTabs(
  arrows: readonly EdgeArrow[],
  scrollLeft: number,
  width: number,
  scale = VALLEY_SCALE,
  chip: { width: number; height: number } = EDGE_CHIP,
  needy: ReadonlySet<PlaceId> = new Set(),
  /** The valley pixel rows in view (a phone's tray hides the bottom ones); a chip stays inside them. */
  seen: { from: number; to: number } = { from: 0, to: VALLEY_SIZE.height },
): Map<PlaceId, number> {
  const out = new Map<PlaceId, number>();
  const half = chip.height / scale / 2;
  for (const side of ['left', 'right'] as const) {
    const column = side === 'left' ? [0, chip.width] : [width - chip.width, width];
    const inColumn = (p: (typeof PLACES)[number]): boolean => {
      const from = p.rect.x * scale - scrollLeft;
      const to = (p.rect.x + p.rect.width) * scale - scrollLeft;
      return to > (column[0] ?? 0) && from < (column[1] ?? 0);
    };
    const blocked = PLACES.filter(inColumn).map(
      (p) => [p.rect.y - BUBBLE_ABOVE, p.rect.y + p.rect.height + PLATE_BELOW] as const,
    );
    const taken: number[] = [];
    const mine = [...arrows]
      .filter((x) => x.side === side && !inColumn(placeOf(x.place)))
      .sort((p, q) => Number(needy.has(q.place)) - Number(needy.has(p.place)) || p.y - q.y);
    for (const a of mine) {
      let best: number | null = null;
      for (
        let y = Math.ceil(Math.max(half, seen.from + half));
        y <= Math.min(VALLEY_SIZE.height, seen.to) - half;
        y += 1
      ) {
        if (blocked.some(([top, bottom]) => y + half > top && y - half < bottom)) continue;
        if (taken.some((t) => Math.abs(t - y) < half * 2)) continue;
        if (best === null || Math.abs(y - a.y) < Math.abs(best - a.y)) best = y;
      }
      if (best === null) continue;
      taken.push(best);
      out.set(a.place, best);
    }
  }
  return out;
}

/** Valley pixels of breathing room a place keeps from the edge it is pulled to. */
const PAN_PAD = 3;
/** How far (of a window's width or height) a pan may move to pull a cut place in. */
const PAN_REACH = 0.75;
/** Valley pixels under a place's rectangle that its name plate takes (it is part of what must not be cut). */
const PAN_PLATE = PLATE_BELOW + 8;

/**
 * Where a panning valley comes to rest (variant A of `VALLEY_PAN`): the scroll (CSS px) nearest `at` that cuts no place by the window's
 * edges, the floating HUD (`inset` CSS px at the top) or the tray under it, without showing fewer places whole than `at` does. A place
 * counts with its name plate. Where `at` already cuts none (or nothing better is within reach, a place at the very edge of the valley) it
 * is returned as it is; a pan moves at most three quarters of a window. Candidates are the scrolls that put a place's edge a little inside the window's.
 */
export function settledPan(
  at: { left: number; top: number },
  view: { width: number; height: number },
  scale = VALLEY_SCALE,
  inset = 0,
): { left: number; top: number } {
  const w = view.width / scale;
  const h = view.height / scale;
  const top0 = inset / scale;
  const maxX = Math.max(0, VALLEY_SIZE.width - w);
  const maxY = Math.max(0, VALLEY_SIZE.height - h);
  const boxes = PLACES.map((p) => ({
    x0: p.rect.x,
    x1: p.rect.x + p.rect.width,
    y0: p.rect.y,
    y1: p.rect.y + p.rect.height + PAN_PLATE,
  }));
  const count = (x: number, y: number): { cut: number; whole: number } => {
    let cut = 0;
    let whole = 0;
    for (const b of boxes) {
      const overlaps = b.x1 > x && b.x0 < x + w && b.y1 > y + top0 && b.y0 < y + h;
      if (!overlaps) continue;
      if (b.x0 >= x && b.x1 <= x + w && b.y0 >= y + top0 && b.y1 <= y + h) whole += 1;
      else cut += 1;
    }
    return { cut, whole };
  };
  const clamp = (v: number, max: number): number => Math.min(max, Math.max(0, v));
  const x0 = at.left / scale;
  const y0 = at.top / scale;
  const here = count(x0, y0);
  if (here.cut === 0) return at;
  const xs = new Set([x0]);
  const ys = new Set([y0]);
  for (const b of boxes) {
    xs.add(clamp(b.x0 - PAN_PAD, maxX));
    xs.add(clamp(b.x1 + PAN_PAD - w, maxX));
    ys.add(clamp(b.y0 - top0 - PAN_PAD, maxY));
    ys.add(clamp(b.y1 + PAN_PAD - h, maxY));
  }
  let best = { x: x0, y: y0, cut: here.cut, dist: 0 };
  for (const x of xs) {
    for (const y of ys) {
      // Within a window's reach: a map never leaps away from what the player was looking at.
      if (Math.abs(x - x0) > w * PAN_REACH || Math.abs(y - y0) > h * PAN_REACH) continue;
      const c = count(x, y);
      if (c.whole < here.whole) continue;
      const dist = Math.abs(x - x0) + Math.abs(y - y0);
      if (c.cut < best.cut || (c.cut === best.cut && dist < best.dist)) {
        best = { x, y, cut: c.cut, dist };
      }
    }
  }
  if (best.dist === 0) return at;
  return { left: Math.round(best.x * scale), top: Math.round(best.y * scale) };
}

/** The places in reading order (west to east, north to south): the list of buttons and the arrow keys. */
export function readingOrder(): PlaceId[] {
  return [...PLACES].sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y).map((p) => p.id);
}

// --- Wandering creatures ---

export interface Walker {
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Faces left (the sprite is drawn mirrored). */
  flip: boolean;
  /** Steps taken; a hop on every other step while walking. */
  steps: number;
  /** Ticks left to stand still at a waypoint. */
  rest: number;
}

/** A waypoint inside `area` (whole pixels), from the seeded generator. */
function waypoint(rng: Rng, area: Rect): { x: number; y: number } {
  return {
    x: area.x + int(rng, Math.max(1, area.width)),
    y: area.y + int(rng, Math.max(1, area.height)),
  };
}

/**
 * A new walker in `area`. With `spread`, it starts in its own column (the `index`th of `of`), so idle
 * creatures do not start in a heap; its row and first waypoint come from the generator.
 */
export function newWalker(rng: Rng, area: Rect, spread?: { index: number; of: number }): Walker {
  const rnd = waypoint(rng, area);
  const at =
    spread === undefined
      ? rnd
      : {
          x: area.x + Math.floor(((spread.index + 0.5) * area.width) / Math.max(1, spread.of)),
          y: rnd.y,
        };
  const to = waypoint(rng, area);
  return { x: at.x, y: at.y, tx: to.x, ty: to.y, flip: false, steps: 0, rest: int(rng, 8) };
}

/**
 * One tick of a walker: 1 px towards its waypoint (x first, then y), turning to face the way it goes; at the
 * waypoint it rests a few ticks and picks the next one.
 */
export function stepWalker(w: Walker, rng: Rng, area: Rect): Walker {
  if (w.rest > 0) return { ...w, rest: w.rest - 1 };
  if (w.x === w.tx && w.y === w.ty) {
    const to = waypoint(rng, area);
    return { ...w, tx: to.x, ty: to.y, rest: 4 + int(rng, 12) };
  }
  const dx = Math.sign(w.tx - w.x);
  const dy = dx === 0 ? Math.sign(w.ty - w.y) : 0;
  return {
    ...w,
    x: w.x + dx,
    y: w.y + dy,
    flip: dx === 0 ? w.flip : dx < 0,
    steps: w.steps + 1,
  };
}

/** The hop: 1 px up on every other step while walking. */
export function hopOf(w: Walker): number {
  const walking = w.rest === 0 && (w.x !== w.tx || w.y !== w.ty);
  return walking && w.steps % 2 === 1 ? 1 : 0;
}

// --- Depth and the gap between creatures ---

/** The closest two creatures may stand (Chebyshev, in pixels): a whole 16 px sprite, so none overlaps another. */
export const MIN_GAP = 16;

/** A creature's sprite is 16 px: its feet are at its top plus this. */
const SPRITE_PX = 16;

/**
 * The draw order of a creature standing with its top-left at (`x`, `y`): the lower its feet, the more in front
 * (a whole number to use as a z-index), ties by x. A creature never draws over one that stands in front of it.
 */
export function depthOf(x: number, y: number): number {
  return Math.round(y + SPRITE_PX) * 256 + Math.min(255, Math.max(0, Math.round(x)));
}

/** A gap between creatures: one number (a square), or sideways and downwards apart (a scene with nameplates). */
export type Gap = number | { x: number; y: number };

const gapOf = (gap: Gap): { x: number; y: number } =>
  typeof gap === 'number' ? { x: gap, y: gap } : gap;

/** How many gaps apart two creatures are: under 1 means they are too close (for a square gap, Chebyshev under the gap). */
function apart(a: { x: number; y: number }, b: { x: number; y: number }, gap: Gap): number {
  const g = gapOf(gap);
  return Math.max(Math.abs(a.x - b.x) / g.x, Math.abs(a.y - b.y) / g.y);
}

/** Places in `area` a whole gap apart from each other, row by row (the spots a crowd starts from). */
export function crowdSlots(area: Rect, gap: Gap = MIN_GAP): { x: number; y: number }[] {
  const g = gapOf(gap);
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < area.height; y += g.y) {
    for (let x = 0; x < area.width; x += g.x) out.push({ x: area.x + x, y: area.y + y });
  }
  return out;
}

/**
 * One tick of a walker among others: as `stepWalker`, but a step that would bring it nearer than the gap to
 * another creature (nearer than it already was) is not taken: it waits a moment and picks another waypoint, so
 * two creatures facing each other do not stand blocked for ever. Deterministic from the walker's own generator.
 */
export function stepApart(
  w: Walker,
  rng: Rng,
  area: Rect,
  others: readonly { x: number; y: number }[],
  gap: Gap = MIN_GAP,
): Walker {
  const next = stepWalker(w, rng, area);
  if (next.x === w.x && next.y === w.y) return next;
  for (const o of others) {
    const after = apart(next, o, gap);
    if (after < 1 && after < apart(w, o, gap)) {
      const to = waypoint(rng, area);
      return { ...w, tx: to.x, ty: to.y, rest: 2 + int(rng, 4) };
    }
  }
  return next;
}
