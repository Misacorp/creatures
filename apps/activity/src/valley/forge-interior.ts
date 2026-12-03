/**
 * The Forge seen from inside (`ForgeInside` in `ForgeScenes.tsx`; Misa, 2026-11-11): a workshop room laid out on a 128 x 176 logical
 * canvas (`ROOM`; the Art session's preview of the set `valley-forge-interior` has the same layout, with the anvils moved to make room
 * for up to four). The scene fills the window (Misa, 2026-11-15: "it should fill the screen, even if the clickable elements are still in
 * the middle"): the room is centred sideways at a whole pixel scale, the back wall and the floor are tiled to every edge, the floor goes
 * on below the front zone, and the new edges are dressed with quiet pieces (windows, a lantern, a tool rack, barrels, sacks, a woodpile).
 * Pure: the scene's size goes in, boxes and placements come out. The pieces are `forge-interior-art.ts` (by name).
 *
 * The room, in room pixels from its top-left (the anchor of each piece is its top-left; [C] is clickable):
 * - back wall 128x56 tiled sideways, moved 40 to the right (the furnace hides one window); floor tiles from y 56 down, to every edge,
 *   the rug first on them, furnace-glow 128x40 at (0, 56) over them, under the props.
 * - on the wall: window-2 (46, 9), shelf (56, 24), lantern-hanging (79, 6), hanging-tools (98, 6), [C] door (98, 26) with its mat (98, 58).
 * - furnace 48x52 at (2, 11) [C]: a click opens the project board.
 * - two benches 32x20 at (60, 52) and (96, 82): other players' smiths stand behind them, two to a bench, small, at x 69, 83 and 105, 119.
 * - the player's anvils [C], two to a row: centres x 32 and 74, rows y 72 and 134; each cell has the smith (16x16) at its top, the anvil
 *   (16x16) 12 below it and the name plate 28 down. The dashed outline of the next anvil takes the next cell.
 * - [C] chest (the bag) (6, 110), plans-board (the plans) (36, 106), finished-crate (the floor) (74, 112); the sealed crate (a prop that is there only while it holds pieces, `CRATE_AT`) (102, 105).
 * - dressing: coal-heap (6, 66), cat (44, 66), woodpile (2, 138), sacks (4, 160), bucket (52, 164), barrel-stack (100, 124), gear-rack
 *   (102, 150).
 * The working height (`ESSENTIAL_H`) is what must be in view whatever the window; the rest of the front zone is dressing and may be cut.
 */
import type { Placement } from '../games/art/pixel';
import { CHEST_PROP, ANVIL_PROP } from './forge-props';
import { largestScale } from './place-layout';
import { CELL_H, FLOOR_PLATE_X, type Cell, type Pt } from './forge-canvas';
import { PIECE_SIZE, interiorSprite, type InteriorPiece } from './forge-interior-art';
import type { SceneGeometry } from './SceneFrame';

/** The art's room in scene pixels (its phone layout), and the working height that always stays in view. */
export const ROOM = { w: 128, h: 176 } as const;
export const ROOM_H = ROOM.h;
export const ESSENTIAL_H = 170;

/**
 * The short-window arrangement (a Discord popout, 800 x 480): the room's two rows of anvils need a window 170 scene pixels tall, so on a
 * short one the whole room would stand at pixel scale 1 with 14 to 16 px targets whose 44 px hit pads overlap. The short arrangement
 * needs only `SHORT_H` scene pixels (one row of anvils under the back zone, the bag and the plans to the left of the room, the crates to
 * its right) and `SHORT_W` across, so the same window is drawn at scale 2 and every target keeps its own 44 px pad. Used only where the
 * normal room would be at scale 1 and this one fits at 2 or more (`interiorScale`); it is the same room, the same pieces, spread sideways.
 */
export const SHORT_W = 372;
export const SHORT_H = 146;
/** Where the short arrangement's span starts and ends sideways, in room pixels (the bag's left edge to the sealed crate's right edge). */
const SHORT_FROM = -56;
const SHORT_TO = 294;
/** The span's right end while no sealed crate stands there: the finished crate's right edge (the span is what is on the floor, so it stays centred). */
const SHORT_TO_BARE = 254;

/** The most background smiths (two to a bench, two benches). */
export const BACK_SPOTS = 4;

/** Where each piece of the room stands, in room pixels. */
export const ROOM_AT = {
  furnace: { x: 2, y: 11 },
  'window-2': { x: 46, y: 9 },
  shelf: { x: 56, y: 24 },
  'lantern-hanging': { x: 79, y: 6 },
  'hanging-tools': { x: 98, y: 6 },
  door: { x: 98, y: 26 },
  'door-mat': { x: 98, y: 58 },
  workbench: { x: 60, y: 52 },
  'coal-heap': { x: 6, y: 66 },
  cat: { x: 44, y: 66 },
  chest: { x: 6, y: 110 },
  'plans-board': { x: 36, y: 106 },
  'finished-crate': { x: 74, y: 112 },
  woodpile: { x: 2, y: 138 },
  rug: { x: 40, y: 146 },
  'barrel-stack': { x: 100, y: 124 },
  'gear-rack': { x: 102, y: 150 },
  sacks: { x: 4, y: 160 },
  bucket: { x: 52, y: 164 },
  'furnace-glow': { x: 0, y: 56 },
} as const satisfies Partial<Record<InteriorPiece | 'chest', Pt>>;
/**
 * Where the sealed crate stands (V-FORGE-5): at the right of the front cluster, beside the crate of finished pieces, on the spot the
 * quench trough had (the trough moved to the wide window's right edge). Its box is the art's 20 x 18.
 */
export const CRATE_AT: Pt = { x: 102, y: 105 };
/** The second bench, and how far the wall is moved to the right. */
const BENCH_B: Pt = { x: 96, y: 82 };
const WALL_SHIFT = 40;
/** Where the smiths' feet stand behind each bench, and the centres of the four spots, in room pixels. */
const BACK_FEET = [58, 58, 88, 88] as const;
const BACK_CENTRES = [69, 83, 105, 119] as const;
/** The short arrangement's: 22 scene pixels (44 CSS px at scale 2) between neighbours, the second bench moved right to hold its two. */
const SHORT_BACK_CENTRES = [64, 86, 112, 134] as const;
const SHORT_BENCH_B: Pt = { x: 107, y: 82 };
/** The short arrangement's anvil cells (one row, 62 apart: 124 CSS px at scale 2, over the widest a plate gets (the 96 px name plus its level and rim, about 112; `PLATE_MAX_CSS` 120), so two long names never meet) and the props' top-lefts. */
const SHORT_CELL_X = [17, 79, 141, 203] as const;
const SHORT_ROW_Y = 108;
const SHORT_CHEST: Pt = { x: -56, y: 76 };
const SHORT_PLANS: Pt = { x: -30, y: 72 };
const SHORT_CRATE: Pt = { x: 234, y: 78 };
const SHORT_SEALED: Pt = { x: 274, y: 76 };
/** The anvils' cells: the centre x of each of the two columns, the top y of each of the two rows, and a cell's width. */
const COL_X = [32, 74] as const;
const ROW_Y = [72, 134] as const;
const CELL_W = 34;

/**
 * What stands at the new edges of a wide window, in room pixels (x may be negative: left of the room, or past 128: right of it). The
 * clickable cluster stays centred; these are quiet pieces with no plate and no tap.
 */
const EDGE_DRESSING: readonly { piece: InteriorPiece; x: number; y: number }[] = [
  // left of the room
  { piece: 'barrel', x: -16, y: 60 },
  { piece: 'sacks', x: -26, y: 94 },
  { piece: 'barrel-stack', x: -32, y: 124 },
  { piece: 'woodpile', x: -34, y: 150 },
  { piece: 'barrel', x: -62, y: 62 },
  { piece: 'sacks', x: -76, y: 150 },
  // right of the room
  { piece: 'barrel', x: 132, y: 60 },
  { piece: 'woodpile', x: 134, y: 96 },
  { piece: 'barrel-stack', x: 136, y: 130 },
  { piece: 'sacks', x: 142, y: 162 },
  { piece: 'barrel', x: 164, y: 62 },
  { piece: 'quench-trough', x: 164, y: 100 },
  { piece: 'barrel-stack', x: 176, y: 140 },
];

/**
 * The side walls: the wall tile has its windows 64 apart, so between two of them there is a gap 42 wide with its middle at 32 + 64 k
 * (room pixels). Going outward from the room each gap holds one thing, in turn: a tool rack, a pair of narrow windows (four apart), a
 * lantern. The right side starts one along, so the two sides do not mirror.
 */
function wallDressing(from: number, to: number): { piece: InteriorPiece; x: number; y: number }[] {
  const kinds = ['tool-rack', 'window-2', 'lantern-hanging'] as const;
  const out: { piece: InteriorPiece; x: number; y: number }[] = [];
  const put = (kind: (typeof kinds)[number], centre: number): void => {
    if (kind === 'tool-rack') out.push({ piece: kind, x: centre - 16, y: 8 });
    else if (kind === 'lantern-hanging') out.push({ piece: kind, x: centre - 12, y: 6 });
    else out.push({ piece: kind, x: centre - 14, y: 9 }, { piece: kind, x: centre + 2, y: 9 });
  };
  for (let k = 0; -32 - 64 * k + 21 > from; k += 1) put(kinds[k % 3] ?? 'tool-rack', -32 - 64 * k);
  for (let k = 0; 160 + 64 * k - 21 < to; k += 1)
    put(kinds[(k + 1) % 3] ?? 'tool-rack', 160 + 64 * k);
  return out;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface InteriorLayout {
  /** The room's top-left in scene pixels. */
  ox: number;
  oy: number;
  furnace: Box;
  /** The door with its mat, the way out. */
  door: Box;
  /** The two benches' top-lefts. */
  benches: [Pt, Pt];
  /** Where a background smith stands: the centre x and the feet's y, scene pixels. */
  backSpots: { x: number; y: number }[];
  cells: Cell[];
  plans: Box;
  chest: Box;
  crate: Box;
  /** The sealed crate (20 x 18, standing on its bottom row). */
  sealed: Box;
}

/** The most the interior is ever enlarged: whole pixels, as the other canvas places (`SCALE_MAX` of the Bonfire, the stall). */
export const INTERIOR_SCALE_MAX = 8;

/**
 * The interior's pixel scale: the largest whole number at which the room still fits the window, so a big window shows a big room and its
 * clickable things stay comfortable to click (Misa, 2026-11-16: on a very wide window everything was tiny in the middle). The room is
 * never wider than the window (`ROOM.w` times the scale at most the width) nor is its working height cut off (`ESSENTIAL_H` times the
 * scale at most the height); never under 1, never over `INTERIOR_SCALE_MAX`. The size depends on the window alone, never on how many
 * anvils there are, so the scene does not change size while you are in it. The edges of a window the room does not fill are tiled.
 */
export function interiorScale(width: number, height: number): number {
  const tall = largestScale(width, height, (s) => tallFits(s, width, height), {
    min: 1,
    max: INTERIOR_SCALE_MAX,
  });
  if (tall >= 2) return tall;
  // Where the room would stand at 1, the short arrangement at 2 or more is the better picture (44 px pads that do not overlap).
  const short = largestScale(width, height, (s) => s * SHORT_W <= width && s * SHORT_H <= height, {
    min: 1,
    max: INTERIOR_SCALE_MAX,
  });
  return short >= 2 ? short : 1;
}

/**
 * Whether the normal room fits a window at scale `s`: the width, and the working height as the scene counts it (`sceneGeometry` rounds
 * the height up). `isShortRoom` is the same test turned round, so the scale and the arrangement never disagree.
 */
function tallFits(s: number, width: number, height: number): boolean {
  return s * ROOM.w <= width && Math.ceil(height / s) >= ESSENTIAL_H;
}

/** Whether a scene of `g`'s size is drawn in the short arrangement: at scale 2 or more with less than the normal room's height. */
export function isShortRoom(g: Pick<SceneGeometry, 's' | 'H'>): boolean {
  return g.s >= 2 && g.H < ESSENTIAL_H;
}

/**
 * The layout for `slots` cells (the anvils owned, plus one for the next to buy) in a scene of `g`'s size. `sealed`: the sealed crate is
 * on the floor; the short arrangement stands its span (and so its middle) on what is there, so without the crate it is not left of centre.
 */
export function interiorLayout(
  g: Pick<SceneGeometry, 'W' | 'H' | 'cx' | 's'>,
  slots: number,
  sealed = false,
): InteriorLayout {
  if (isShortRoom(g)) return shortLayout(g, slots, sealed);
  const ox = g.cx - ROOM.w / 2;
  const oy = 0;
  const at = (p: Pt): Pt => ({ x: ox + p.x, y: oy + p.y });
  const box = (piece: InteriorPiece, p: Pt): Box => ({ ...at(p), ...PIECE_SIZE[piece] });
  const cells: Cell[] = Array.from({ length: Math.min(slots, 4) }, (_, i) => {
    const cx = ox + (COL_X[i % 2] ?? 32);
    const y = oy + (ROW_Y[Math.floor(i / 2)] ?? 72);
    const ax = cx - 8;
    return {
      x: cx - CELL_W / 2,
      y,
      w: CELL_W,
      h: CELL_H,
      anvil: { x: ax, y: y + 12 },
      smith: { x: ax, y },
    };
  });
  const door = at(ROOM_AT.door);
  return {
    ox,
    oy,
    furnace: box('furnace', ROOM_AT.furnace),
    door: { ...door, w: PIECE_SIZE.door.w, h: PIECE_SIZE.door.h + PIECE_SIZE['door-mat'].h },
    benches: [at(ROOM_AT.workbench), at(BENCH_B)],
    backSpots: BACK_CENTRES.map((x, i) => ({ x: ox + x, y: oy + (BACK_FEET[i] ?? 58) })),
    cells,
    plans: box('plans-board', ROOM_AT['plans-board']),
    chest: { ...at(ROOM_AT.chest), w: 16, h: 16 },
    crate: box('finished-crate', ROOM_AT['finished-crate']),
    sealed: { ...at(CRATE_AT), w: 20, h: 18 },
  };
}

/** The short arrangement (`SHORT_W`): the back zone as it is, one row of anvils under it, the bag and plans left, the crates right. */
function shortLayout(g: Pick<SceneGeometry, 'cx'>, slots: number, sealed: boolean): InteriorLayout {
  const ox = g.cx - Math.round((SHORT_FROM + (sealed ? SHORT_TO : SHORT_TO_BARE)) / 2);
  const oy = 0;
  const at = (p: Pt): Pt => ({ x: ox + p.x, y: oy + p.y });
  const box = (piece: InteriorPiece, p: Pt): Box => ({ ...at(p), ...PIECE_SIZE[piece] });
  const cells: Cell[] = Array.from({ length: Math.min(slots, 4) }, (_, i) => {
    const cx = ox + (SHORT_CELL_X[i] ?? 17);
    const y = oy + SHORT_ROW_Y;
    const ax = cx - 8;
    return {
      x: cx - CELL_W / 2,
      y,
      w: CELL_W,
      h: CELL_H,
      anvil: { x: ax, y: y + 12 },
      smith: { x: ax, y },
    };
  });
  const door = at(ROOM_AT.door);
  return {
    ox,
    oy,
    furnace: box('furnace', ROOM_AT.furnace),
    door: { ...door, w: PIECE_SIZE.door.w, h: PIECE_SIZE.door.h + PIECE_SIZE['door-mat'].h },
    benches: [at(ROOM_AT.workbench), at(SHORT_BENCH_B)],
    backSpots: SHORT_BACK_CENTRES.map((x, i) => ({ x: ox + x, y: oy + (BACK_FEET[i] ?? 58) })),
    cells,
    plans: box('plans-board', SHORT_PLANS),
    chest: { ...at(SHORT_CHEST), w: 16, h: 16 },
    crate: box('finished-crate', SHORT_CRATE),
    sealed: { ...at(SHORT_SEALED), w: 20, h: 18 },
  };
}

/**
 * How far (scene pixels) the Floor's plate sits off its crate's middle: it dodges the anvils' speech bubbles beside the crate in the
 * normal room (`FLOOR_PLATE_X`); in the short arrangement nothing is beside it.
 */
export function floorPlateX(g: Pick<SceneGeometry, 's' | 'H'>): number {
  return isShortRoom(g) ? 0 : FLOOR_PLATE_X;
}

/** The widest "Floor" and "Sealed crate" plates are in CSS px, half each, and a little air between them. */
const CRATE_PLATES_CSS = 80;

/**
 * How far (scene pixels) the sealed crate's plate sits right of its crate's middle, so it never runs into the Floor's: the two crates stand
 * 28 scene pixels apart, and their plates (50 and 106 CSS px) need more than that at the smaller pixel scales (360 px wide: "Sealed crate"
 * ran into "Floor"). Zero when they already clear each other.
 */
export function sealedPlateX(
  lay: Pick<InteriorLayout, 'crate' | 'sealed'>,
  g: Pick<SceneGeometry, 's' | 'H'>,
): number {
  const floorMid = lay.crate.x + lay.crate.w / 2 + floorPlateX(g);
  const sealedMid = lay.sealed.x + lay.sealed.w / 2;
  return Math.max(0, Math.ceil(floorMid + CRATE_PLATES_CSS / g.s - sealedMid));
}

/**
 * Where the door's plate sits, scene pixels down from the door's top: on the door's foot, not under its mat, so the far smiths' plates
 * (which stand just below and right of it) keep clear.
 */
export function doorPlateAt(): number {
  return PIECE_SIZE.door.h - 8;
}

/**
 * The dressing (Art session, 2026-11-30): the look-alike props nothing opens (racks, barrels, sacks, the woodpile, the trough and the
 * rest of what stands about the floor), drawn dimmer than the clickable things by palette, never by opacity
 * (`interiorSprite` `dim`). The room's structure (wall, floor, windows, lantern, rug, benches, furnace, door) keeps its colours.
 */
export const DRESSING: ReadonlySet<InteriorPiece> = new Set<InteriorPiece>([
  'shelf',
  'tool-rack',
  'hanging-tools',
  'coal-heap',
  'cat',
  'woodpile',
  'sacks',
  'bucket',
  'barrel',
  'barrel-stack',
  'quench-trough',
  'gear-rack',
]);

/** The tiles of one piece along a row, from the first one at or before the left edge to the right edge. */
function across(
  sprite: ReturnType<typeof interiorSprite>,
  w: number,
  left: number,
  edge: number,
  y: number,
): Placement[] {
  const out: Placement[] = [];
  let x = left - Math.ceil(Math.max(0, left) / w) * w;
  while (x < edge) {
    out.push({ sprite, x, y });
    x += w;
  }
  return out;
}

/**
 * The room as sprites on the canvas: the wall and the floor to every edge, the rug and the firelight on the floor, what hangs on the
 * wall, the dressing and props on the floor (and at the edges of a wide window), the door, and an anvil for each cell owned and the
 * three props. The benches are not here: they stand in front of the smiths behind them, so they are drawn over those (`ForgeInside`).
 * `night` picks the palette.
 */
export function interiorSceneDraw(owned: number, slots: number, night: boolean, sealed = false) {
  return (g: SceneGeometry): Placement[] => {
    const lay = interiorLayout(g, slots, sealed);
    const sprite = (piece: InteriorPiece): ReturnType<typeof interiorSprite> =>
      interiorSprite(piece, night, DRESSING.has(piece));
    const out: Placement[] = [];
    out.push(
      ...across(sprite('back-wall'), PIECE_SIZE['back-wall'].w, lay.ox + WALL_SHIFT, g.W, lay.oy),
    );
    const tile = PIECE_SIZE.floor;
    for (let y = lay.oy + PIECE_SIZE['back-wall'].h; y < g.H; y += tile.h) {
      out.push(...across(sprite('floor'), tile.w, lay.ox, g.W, y));
    }
    const put = (piece: InteriorPiece, x: number, y: number): Placement => ({
      sprite: sprite(piece),
      x: lay.ox + x,
      y: lay.oy + y,
    });
    const at = (piece: keyof typeof ROOM_AT & InteriorPiece): Placement =>
      put(piece, ROOM_AT[piece].x, ROOM_AT[piece].y);
    const short = isShortRoom(g);
    // What is in view (room x of the scene's left and right edges).
    const from = -lay.ox;
    const to = g.W - lay.ox;
    const seen = (piece: InteriorPiece, x: number): boolean =>
      x + PIECE_SIZE[piece].w > from && x < to;
    // The side walls' dressing (racks, narrow windows, lanterns), going outward.
    const wall = wallDressing(from, to);
    out.push(at('rug'), at('furnace-glow'));
    for (const d of wall) out.push(put(d.piece, d.x, d.y));
    out.push(at('window-2'), at('lantern-hanging'), at('hanging-tools'), at('shelf'));
    out.push(at('furnace'), at('door'), at('door-mat'));
    // The short arrangement keeps the floor clear for its targets: the front dressing and the edge dressing near them are left out.
    if (!short) {
      out.push(at('coal-heap'), at('cat'), at('woodpile'), at('sacks'), at('bucket'));
      out.push(at('barrel-stack'));
    }
    for (const d of EDGE_DRESSING)
      if (
        seen(d.piece, d.x) &&
        (!short || d.x + PIECE_SIZE[d.piece].w < SHORT_FROM || d.x > SHORT_TO)
      )
        out.push(put(d.piece, d.x, d.y));
    if (!short) out.push(at('gear-rack'));
    out.push(
      ...lay.cells.slice(0, owned).map((c) => ({ sprite: ANVIL_PROP, x: c.anvil.x, y: c.anvil.y })),
      { sprite: sprite('plans-board'), x: lay.plans.x, y: lay.plans.y },
      { sprite: CHEST_PROP, x: lay.chest.x, y: lay.chest.y },
      { sprite: sprite('finished-crate'), x: lay.crate.x, y: lay.crate.y },
    );
    return out;
  };
}
