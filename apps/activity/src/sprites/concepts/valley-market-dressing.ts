/**
 * Market dressing, concept art (not in the game): quiet, non-clickable props that fill the field round the Market
 * stall (`valley-glow/market`): crates, barrels, sacks, a handcart, bunting posts, a lamp post, a flower tub and a
 * trodden market-square ground patch, plus a suggested layout. Same glow look as the stall (ink outline, the
 * stall's wood and teal, night is the main palette, `alts.day` recolours the same pixels), drawn a little quieter
 * than a clickable prop: duller fills, no glints, no bright counter-top edge. Each piece is a list of parts
 * painted by the small helpers below, so the result is plain pixel data like any sprite.
 */
import type { SpriteDef } from '../sprite-data';
import { VALLEY_GLOW_CONCEPTS } from './valley-glow';
import type { ConceptSet } from './index';

type Grid = string[][];
type Built = { sprite: SpriteDef; day: Record<string, string> };

/** Every colour a piece may use: night and day. A piece's palette is the keys it really draws. */
export const COLOURS: Record<string, readonly [string, string]> = {
  k: ['#0d0a1a', '#0d0a1a'],
  v: ['#8a5240', '#9c6a3c'],
  w: ['#3a2a48', '#6a4630'],
  u: ['#b87848', '#c99a58'],
  n: ['#8a7a6a', '#c8a878'],
  N: ['#5a4e5c', '#a08a64'],
  T: ['#2f8a78', '#2a8a8a'],
  a: ['#1f5a5a', '#1f6a6a'],
  A: ['#e8d8b0', '#f4ecd0'],
  p: ['#d0608a', '#e0608c'],
  g: ['#d8a838', '#f0b830'],
  r: ['#b84a3c', '#c8503c'],
  L: ['#2f7a4a', '#3b6b43'],
  l: ['#1f5a3c', '#2f5a38'],
  R: ['#c0a468', '#d8bc80'],
  x: ['#112430', '#2f5a38'],
  i: ['#4a4668', '#4a4858'],
  y: ['#ffd966', '#cdbf9c'],
  '1': ['#3a4a34', '#4c8a4c'],
  '2': ['#5e5a34', '#56964f'],
  '3': ['#8a7238', '#609e56'],
  // the trodden ground (the shared work-site ground's colours)
  b: ['#3a2d2c', '#a58558'],
  c: ['#5e4a3c', '#cdb184'],
  d: ['#2c2222', '#8c7048'],
  e: ['#4a3b36', '#b8996a'],
  P: ['#8a7a74', '#d4ccbc'],
  S: ['#8a7a48', '#d8bc6a'],
  G: ['#2f5a44', '#3b6b43'],
};

const blank = (w: number, h: number): Grid =>
  Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
const px = (g: Grid, x: number, y: number, c: string): void => {
  const row = g[y];
  if (row !== undefined && x >= 0 && x < row.length) row[x] = c;
};
const rect = (g: Grid, x: number, y: number, w: number, h: number, c: string): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(g, x + i, y + j, c);
};
const stamp = (g: Grid, x: number, y: number, rows: readonly string[]): void => {
  rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== '.') px(g, x + i, y + j, c);
    }),
  );
};
const box = (g: Grid, x: number, y: number, w: number, h: number, fill: string): void => {
  rect(g, x, y, w, h, 'k');
  rect(g, x + 1, y + 1, w - 2, h - 2, fill);
};
/** A small deterministic hash, 0 to 1 (never `Math.random`). */
const hash = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** The sprite and its day palette from a grid: only the keys it draws, at most 16. */
function finish(g: Grid): Built {
  const used = new Set(g.flat());
  used.delete('.');
  const palette: Record<string, string> = {};
  const day: Record<string, string> = {};
  for (const key of used) {
    const c = COLOURS[key];
    if (c === undefined) throw new Error(`no colour for key "${key}"`);
    palette[key] = c[0];
    day[key] = c[1];
  }
  return { sprite: { palette, rows: g.map((r) => r.join('')) }, day };
}

/** A contact shadow under a prop: a row of `x` between x0 and x1 on row y, only where nothing is drawn. */
const shadow = (g: Grid, x0: number, x1: number, y: number): void => {
  for (let x = x0; x <= x1; x++) if (g[y]?.[x] === '.') px(g, x, y, 'x');
};

/** A plank crate: ink edge, wood fill, a dark brace across, a seam. */
function crate(g: Grid, x: number, y: number, w: number, h: number): void {
  box(g, x, y, w, h, 'v');
  const iw = w - 2;
  const ih = h - 2;
  // the brace: a diagonal from corner to corner in the shade colour
  for (let i = 0; i < iw; i++)
    px(g, x + 1 + i, y + 1 + Math.floor((i * (ih - 1)) / Math.max(1, iw - 1)), 'w');
  // a dark plank seam under the lid
  rect(g, x + 1, y + 2, iw, 1, 'w');
  // right side in shade
  rect(g, x + w - 2, y + 3, 1, ih - 2, 'w');
}

/** A barrel: bulging staves, two hoops, a lid showing. Top row y, `w` wide at the belly, `h` tall. */
function barrel(g: Grid, x: number, y: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) {
    const edge = j === 0 || j === h - 1 ? 2 : j === 1 || j === h - 2 ? 1 : 0;
    const x0 = x + edge;
    const x1 = x + w - 1 - edge;
    rect(g, x0, y + j, x1 - x0 + 1, 1, 'v');
    px(g, x0, y + j, 'k');
    px(g, x1, y + j, 'k');
    if (j === 0 || j === h - 1) rect(g, x0, y + j, x1 - x0 + 1, 1, 'k');
  }
  // the lid
  rect(g, x + 2, y + 1, w - 4, 1, 'u');
  // staves in shade
  for (let i = 3; i < w - 2; i += 3) for (let j = 2; j < h - 2; j++) px(g, x + i, y + j, 'w');
  // hoops
  for (const j of [3, h - 4]) {
    rect(g, x + 1, y + j, w - 2, 1, 'w');
    px(g, x + 1, y + j, 'k');
    px(g, x + w - 2, y + j, 'k');
  }
  rect(g, x + w - 3, y + 2, 1, h - 4, 'w');
}

const SACK = [
  '...kkk...',
  '..kRRRk..',
  '..kNnNk..',
  '.knnnnnk.',
  'knnnnnnNk',
  'knnnnnnNk',
  'kNnnnnNNk',
  '.kNNNNNk.',
  '..kkkkk..',
];

// ------------------------------------------------------------------ crate-stack, 24x20, base row 18
function crateStack(): Built {
  const g = blank(24, 20);
  crate(g, 1, 8, 13, 11);
  crate(g, 14, 11, 9, 8);
  crate(g, 3, 1, 9, 8);
  // a loose plank leaning on the front
  stamp(g, 15, 5, ['..kkk', '.kvvk', 'kvvwk', 'kvwk.', 'kwk..', 'kk...']);
  shadow(g, 1, 22, 19);
  return finish(g);
}

// ------------------------------------------------------------------ barrel-pair, 20x18, base row 16
function barrelPair(g = blank(20, 18)): Built {
  barrel(g, 1, 2, 10, 15);
  barrel(g, 10, 5, 9, 12);
  // a rope coil on the small barrel's lid
  stamp(g, 12, 3, ['.kkkk.', 'kRRRRk', '.kkkk.']);
  shadow(g, 1, 18, 17);
  return finish(g);
}

// ------------------------------------------------------------------ sack-pile, 20x12, base row 10
function sackPile(): Built {
  const g = blank(20, 12);
  stamp(g, 0, 3, SACK);
  stamp(g, 10, 3, SACK);
  stamp(g, 5, 0, SACK);
  shadow(g, 1, 18, 11);
  return finish(g);
}

// ------------------------------------------------------------------ handcart, 32x20, base row 18
const WHEEL = [
  '..kkkkk..',
  '.kwwvwwk.',
  'kwwwvwwwk',
  'kwwvvvwwk',
  'kvvvuvvvk',
  'kwwvvvwwk',
  'kwwwvwwwk',
  '.kwwvwwk.',
  '..kkkkk..',
];
const APPLES: [number, number, string][] = [
  [8, 3, 'r'],
  [9, 3, 'r'],
  [8, 4, 'r'],
  [9, 4, 'r'],
  [11, 2, 'g'],
  [12, 2, 'g'],
  [11, 3, 'g'],
  [12, 3, 'g'],
  [14, 3, 'r'],
  [15, 3, 'r'],
  [14, 4, 'r'],
  [15, 4, 'r'],
  [17, 2, 'L'],
  [18, 2, 'L'],
  [17, 3, 'L'],
  [18, 3, 'L'],
  [20, 3, 'g'],
  [21, 3, 'g'],
  [20, 4, 'g'],
  [21, 4, 'g'],
  [23, 4, 'r'],
  [24, 4, 'r'],
];
function handcart(): Built {
  const g = blank(32, 20);
  // the produce heap, then the bed over it
  rect(g, 7, 4, 19, 4, 'k');
  for (const [x, y, c] of APPLES) px(g, x, y, c);
  for (let x = 8; x < 25; x++) px(g, x, 5, hash(x, 5) > 0.5 ? 'L' : 'l');
  rect(g, 7, 6, 19, 1, 'L');
  box(g, 5, 7, 23, 7, 'v');
  rect(g, 6, 9, 21, 1, 'w');
  rect(g, 6, 12, 21, 1, 'w');
  for (const x of [11, 17, 23]) rect(g, x, 8, 1, 5, 'w');
  // the handles lean down at the left, a prop leg at the right
  for (let i = 0; i < 6; i++) {
    px(g, 4 - i, 11 + i, 'k');
    px(g, 3 - i, 11 + i, 'k');
    px(g, 4 - i, 12 + i, 'v');
  }
  rect(g, 0, 17, 4, 1, 'k');
  rect(g, 25, 14, 3, 5, 'k');
  rect(g, 26, 14, 1, 4, 'w');
  stamp(g, 9, 9, WHEEL);
  shadow(g, 0, 28, 19);
  return finish(g);
}

// variant B: a fruit barrow: one front wheel, a deep tub of fruit, two legs behind
function fruitBarrow(): Built {
  const g = blank(32, 20);
  // fruit heap
  for (let x = 9; x < 24; x++) {
    const top = 3 + Math.round(Math.abs(x - 16) / 3);
    for (let y = top; y < 8; y++) {
      const h = hash(x, y, 4);
      px(g, x, y, h < 0.3 ? 'r' : h < 0.6 ? 'g' : h < 0.8 ? 'p' : 'L');
    }
  }
  for (let x = 8; x < 25; x++) px(g, x, 2 + Math.round(Math.abs(x - 16) / 3), 'k');
  // the tub: a tapered box
  for (let j = 0; j < 7; j++) {
    const x0 = 7 + Math.floor(j / 3);
    const x1 = 26 - Math.floor(j / 3);
    rect(g, x0, 8 + j, x1 - x0 + 1, 1, 'v');
    px(g, x0, 8 + j, 'k');
    px(g, x1, 8 + j, 'k');
  }
  rect(g, 8, 8, 18, 1, 'k');
  rect(g, 9, 14, 15, 1, 'k');
  for (const x of [12, 16, 20]) rect(g, x, 9, 1, 5, 'w');
  rect(g, 8, 11, 18, 1, 'w');
  // two handles to the right, back legs, a wheel at the left
  for (let i = 0; i < 6; i++) {
    px(g, 26 + i, 12 - Math.floor(i / 2), 'k');
    px(g, 26 + i, 13 - Math.floor(i / 2), 'v');
  }
  rect(g, 22, 14, 3, 5, 'k');
  rect(g, 23, 14, 1, 4, 'w');
  stamp(g, 1, 10, WHEEL);
  rect(g, 8, 14, 1, 1, 'k');
  shadow(g, 1, 29, 19);
  return finish(g);
}

// variant C: a small second stall without an awning: a counter, two posts, a slanted shelf of goods
function littleStall(): Built {
  const g = blank(32, 20);
  // posts and a bare cross pole
  for (const x of [4, 25]) {
    rect(g, x, 1, 3, 18, 'k');
    rect(g, x + 1, 2, 1, 16, 'v');
  }
  rect(g, 4, 1, 24, 1, 'k');
  rect(g, 5, 2, 22, 1, 'w');
  rect(g, 4, 3, 24, 1, 'k');
  // hanging dried herbs and a cord
  for (const x of [9, 13, 20]) {
    px(g, x, 4, 'R');
    stamp(g, x - 1, 5, ['.L.', 'LlL', '.l.']);
  }
  // the counter and the goods
  box(g, 3, 11, 26, 8, 'v');
  rect(g, 4, 13, 24, 1, 'w');
  rect(g, 4, 16, 24, 1, 'w');
  for (const x of [10, 16, 22]) rect(g, x, 14, 1, 2, 'w');
  rect(g, 3, 11, 26, 1, 'k');
  rect(g, 4, 12, 24, 1, 'u');
  for (const [x, c] of [
    [6, 'r'],
    [7, 'r'],
    [9, 'g'],
    [10, 'g'],
    [12, 'p'],
    [13, 'p'],
    [16, 'L'],
    [17, 'L'],
    [20, 'r'],
    [21, 'r'],
    [24, 'g'],
    [25, 'g'],
  ] as const) {
    px(g, x, 9, c);
    px(g, x, 10, c);
  }
  shadow(g, 2, 29, 19);
  return finish(g);
}

// ------------------------------------------------------------------ bunting-posts, 64x24, base row 22, tiles sideways
function buntingPosts(): { built: Built; seam: Built } {
  const g = blank(64, 24);
  const post = (x: number): void => {
    rect(g, x, 3, 3, 20, 'k');
    rect(g, x + 1, 4, 1, 18, 'v');
    px(g, x + 1, 3, 'g');
    rect(g, x - 1 < 0 ? x : x - 1, 22, x - 1 < 0 ? 4 : 5, 1, 'k');
  };
  post(0);
  post(32);
  // the string: sags 4 rows between the two posts, then 4 rows again to the tile edge (joins the next tile's post)
  const stringY = (x: number): number => {
    const t = (x % 32) / 32;
    return 4 + Math.round(5 * Math.sin(Math.PI * t));
  };
  for (let x = 2; x <= 63; x++) {
    if (x >= 32 && x <= 34) continue;
    px(g, x, stringY(x), 'R');
  }
  // pennants: a 3-wide, 3-tall flag hanging from the string every 4 px, in the valley's colours
  const colours = ['T', 'A', 'p', 'g'];
  for (let x = 5, i = 0; x < 62; x += 4, i++) {
    if (x >= 31 && x <= 35) continue;
    const y = stringY(x) + 1;
    const c = colours[i % colours.length] ?? 'T';
    rect(g, x, y, 3, 1, c);
    rect(g, x, y + 1, 3, 1, c);
    px(g, x + 1, y + 2, c);
  }
  shadow(g, 0, 3, 23);
  shadow(g, 31, 35, 23);
  const built = finish(g);
  // the seam row: the strip twice side by side would be 128 wide; here only the join, drawn as two halves
  const s = blank(64, 24);
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 32; x++) {
      px(s, x, y, g[y]?.[32 + x] ?? '.');
      px(s, 32 + x, y, g[y]?.[x] ?? '.');
    }
  }
  return { built, seam: finish(s) };
}

// ------------------------------------------------------------------ lamp-post, 24x32, base row 27
function lampPost(): Built {
  const g = blank(24, 32);
  // the warm light on the grass: stepped, dithered rings round the foot
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 24; x++) {
      const d = ((x - 12) / 11.5) ** 2 + ((y - 29) / 2.9) ** 2;
      const odd = (x + y) % 2 === 1;
      let c = '.';
      if (d < 0.2 || (d < 0.28 && !odd)) c = '3';
      else if (d < 0.5 || (d < 0.6 && !odd)) c = '2';
      else if (d < 0.88 || (d < 1 && !odd)) c = '1';
      if (c !== '.') px(g, x, y, c);
    }
  // the foot, the shaft, a curled bracket and the lantern
  stamp(g, 9, 26, ['kkkkkk', 'kvvwwk', 'kkkkkk']);
  rect(g, 11, 9, 4, 17, 'k');
  rect(g, 12, 9, 2, 17, 'i');
  rect(g, 12, 10, 1, 15, 'w');
  rect(g, 10, 14, 6, 1, 'k');
  stamp(g, 9, 2, [
    '..kkkk..',
    '.kiiiik.',
    'kkkkkkkk',
    'kyyyyyyk',
    'kyyyyyyk',
    'kkyyyykk',
    '.kkkkkk.',
  ]);
  rect(g, 11, 0, 4, 2, 'k');
  px(g, 12, 1, 'i');
  px(g, 13, 1, 'i');
  return finish(g);
}

// ------------------------------------------------------------------ flower-tub, 12x12, base row 10
function flowerTub(): Built {
  const g = blank(12, 12);
  stamp(g, 0, 0, [
    '..g....p....',
    '.ggg..ppp.A.',
    '..gL.LpL.AAA',
    '.L.LLL.L.LA.',
    '..LLlLLlLL..',
    '.kkkkkkkkkk.',
    '.kllllllllk.',
    '.kvvwvvwvvk.',
    '.kwvvwvvwvk.',
    '..kvvwvvwk..',
    '..kkkkkkkk..',
  ]);
  px(g, 3, 2, 'g');
  shadow(g, 2, 9, 11);
  return finish(g);
}

// ------------------------------------------------------------------ market-ground, 96x28
function marketGround(): Built {
  const W = 96;
  const H = 28;
  const g = blank(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // a lumpy ellipse: the edge wobbles a little with the angle
      const dx = (x - 47.5) / 47;
      const dy = (y - 13.5) / 13.5;
      const wob =
        0.06 * Math.sin(x * 0.45) + 0.05 * Math.sin(x * 0.17 + 1) + 0.03 * (hash(x, 0, 2) - 0.5);
      const d = Math.sqrt(dx * dx + dy * dy) + wob;
      if (d > 1) continue;
      const r = hash(x, y, 7);
      let c: string;
      if (d > 0.9) c = (x + y) % 2 === 0 ? 'b' : '.';
      else if (d > 0.78) c = r < 0.5 ? 'b' : 'e';
      else c = r < 0.08 ? 'b' : r < 0.2 ? 'c' : 'e';
      if (c !== '.') px(g, x, y, c);
    }
  // two faint cart ruts, a few pebbles and a wisp of straw
  for (let x = 14; x < 82; x++) {
    const y = 15 + Math.round(Math.sin(x / 11) * 2);
    if (g[y]?.[x] === 'e' && x % 3 !== 0) px(g, x, y, 'd');
    if (g[y + 2]?.[x] === 'e' && x % 3 === 1) px(g, x, y + 2, 'd');
  }
  for (const [x, y, c] of [
    [22, 9, 'P'],
    [23, 9, 'P'],
    [40, 19, 'P'],
    [66, 8, 'P'],
    [67, 8, 'P'],
    [74, 18, 'P'],
    [31, 20, 'S'],
    [32, 20, 'S'],
    [33, 19, 'S'],
    [57, 11, 'S'],
    [58, 11, 'S'],
    [10, 14, 'G'],
    [86, 13, 'G'],
  ] as const)
    if (g[y]?.[x] !== '.') px(g, x, y, c);
  return finish(g);
}

// ------------------------------------------------------------------ layout-preview, 128x64
type Cell = { n: string; d: string };
/** Paint a built sprite onto a canvas of night/day colour cells, top-left at (x, y). */
function paint(canvas: (Cell | null)[][], b: Built, x0: number, y0: number): void {
  b.sprite.rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const n = b.sprite.palette[ch];
      const d = b.day[ch] ?? n;
      const line = canvas[y0 + j];
      if (
        n === undefined ||
        d === undefined ||
        line === undefined ||
        x0 + i < 0 ||
        x0 + i >= line.length
      )
        return;
      line[x0 + i] = { n, d };
    }),
  );
}
const dist = (a: string, b: string): number => {
  const p = (s: string, o: number): number => Number.parseInt(s.slice(o, o + 2), 16);
  return (p(a, 1) - p(b, 1)) ** 2 + (p(a, 3) - p(b, 3)) ** 2 + (p(a, 5) - p(b, 5)) ** 2;
};

/** Reduce a canvas of colour cells to at most `max` keys by merging the rarest colour into its nearest. */
function quantise(canvas: (Cell | null)[][], max: number): Built {
  const count = new Map<string, { cell: Cell; n: number }>();
  for (const row of canvas)
    for (const c of row) {
      if (c === null) continue;
      const key = `${c.n}|${c.d}`;
      const e = count.get(key);
      if (e === undefined) count.set(key, { cell: c, n: 1 });
      else e.n++;
    }
  const remap = new Map<string, string>();
  const live = new Map(count);
  while (live.size > max) {
    const [rare] = [...live.entries()]
      .filter(([, v]) => v.cell.n !== '#0d0a1a')
      .sort((a, b) => a[1].n - b[1].n);
    if (rare === undefined) break;
    live.delete(rare[0]);
    let best = '';
    let bd = Infinity;
    for (const [k, v] of live) {
      const dd = dist(v.cell.n, rare[1].cell.n);
      if (dd < bd) {
        bd = dd;
        best = k;
      }
    }
    remap.set(rare[0], best);
    const target = live.get(best);
    if (target !== undefined) target.n += rare[1].n;
  }
  const keys = '0123456789abcdefghijklmnopqrstuvwxyz'.split('');
  const keyOf = new Map<string, string>();
  const palette: Record<string, string> = {};
  const day: Record<string, string> = {};
  for (const [k, v] of live) {
    const key = v.cell.n === '#0d0a1a' ? 'k' : (keys.shift() ?? '?');
    keyOf.set(k, key);
    palette[key] = v.cell.n;
    day[key] = v.cell.d;
  }
  const rows = canvas.map((row) =>
    row
      .map((c) => {
        if (c === null) return '.';
        let k = `${c.n}|${c.d}`;
        while (remap.has(k)) k = remap.get(k) ?? k;
        return keyOf.get(k) ?? '.';
      })
      .join(''),
  );
  return { sprite: { palette, rows }, day };
}

/** Where each piece goes in the layout preview (top-left corner), also written in the set's notes. */
const LAYOUT = {
  ground: [16, 33],
  stall: [34, 6],
  crate: [4, 26],
  barrel: [108, 30],
  sack: [8, 46],
  handcart: [18, 44],
  lamp: [102, 6],
  tub: [97, 36],
  bunting: [62, 40],
} as const;

function layoutPreview(): Built {
  const canvas: (Cell | null)[][] = Array.from({ length: 64 }, () =>
    Array.from({ length: 128 }, () => null),
  );
  const market = VALLEY_GLOW_CONCEPTS.sprites.market;
  if (market === undefined) throw new Error('valley-glow has no market');
  const stall: Built = { sprite: market.sprite, day: market.alts?.day ?? {} };
  paint(canvas, marketGround(), ...LAYOUT.ground);
  paint(canvas, stall, ...LAYOUT.stall);
  paint(canvas, lampPost(), ...LAYOUT.lamp);
  paint(canvas, crateStack(), ...LAYOUT.crate);
  paint(canvas, barrelPair(), ...LAYOUT.barrel);
  paint(canvas, sackPile(), ...LAYOUT.sack);
  paint(canvas, handcart(), ...LAYOUT.handcart);
  paint(canvas, flowerTub(), ...LAYOUT.tub);
  // the bunting hangs from the lamp post across the front, one span only
  const b = buntingPosts().built;
  paint(canvas, b, ...LAYOUT.bunting);
  return quantise(canvas, 16);
}

const prop = (note: string, b: Built): ConceptSet['sprites'][string] => ({
  kind: 'free',
  status: 'draft',
  note,
  sprite: b.sprite,
  alts: { day: b.day },
});

const BUNTING = buntingPosts();
const CART_B = fruitBarrow();
const CART_C = littleStall();

export const VALLEY_MARKET_DRESSING_CONCEPTS: ConceptSet = {
  id: 'valley-market-dressing',
  title: 'Market: dressing',
  requested:
    '2026-12-01 (overnight audit, via the release coordinator): the Market is one stall in an empty field; dress the scene.',
  status: 'draft',
  notes: [
    "Quiet, non-clickable decoration to fill the field round the Market stall (valley-glow/market, 60x48, its counter standing on row 41). Same glow look as the stall: ink outline, the stall's wood and teal, night is the main palette and alts.day recolours the same pixels. Drawn quieter than a clickable prop: duller fills, no glints, no bright edge on the lids. At most 16 colours each.",
    "Each prop has a one-row contact shadow (key x, the glow's shadow colour) under its base row; the dressing draws no ground of its own except market-ground and the lamp's light.",
    'Suggested layout (layout-preview, 128x64, top-left x,y of each piece): market-ground 16,33 (under the stall, centred on its base row 41 + 6); stall 34,6; lamp-post 102,6; crate-stack 4,26; sack-pile 8,46; handcart 18,44; barrel-pair 108,30; flower-tub 97,36; bunting-posts 62,40 (one span). Front props sit lower and later in draw order: draw by base row.',
    'Sizes and base rows (art stands on the base row, the shadow row is one below): crate-stack 24x20 base 18; barrel-pair 20x18 base 16; sack-pile 20x12 base 10; handcart 32x20 base 18; bunting-posts 64x24 base 22 (tiles sideways, posts every 32 px, the `seam` row shows the join); lamp-post 24x32 base 27 (the post is 8 wide; the rest of the canvas is the light on the grass, rows 26 to 31); flower-tub 12x12 base 10; market-ground 96x28 (lies flat, centre it on the stall).',
    "Used in the game (2026-12-02): the Market's scene draws it by day (`valley/market-dressing.ts`), pieces left out where they would cover the broker, the stall's target, the plates or the builders' corner, so a phone shows fewer. The handcart's variant is the one constant `MARKET_CART` (A, B or C; Misa picks from pictures). The bunting hangs beyond the broker instead of in front of it.",
    'By day the lamp is unlit (a plain glass head), its light on the grass becomes slightly lighter grass patches, and the ground is trodden earth like worksite-ground.',
  ],
  ...(VALLEY_GLOW_CONCEPTS.backdrop === undefined
    ? {}
    : { backdrop: VALLEY_GLOW_CONCEPTS.backdrop }),
  sprites: {
    'crate-stack': prop(
      'Crate stack, 24x20, base row 18: two crates side by side, one on top, a loose plank leaning on the front.',
      crateStack(),
    ),
    'barrel-pair': prop(
      'Barrel pair, 20x18, base row 16: a tall barrel and a shorter one with a rope coil on its lid.',
      barrelPair(),
    ),
    'sack-pile': prop(
      'Sack pile, 20x12, base row 10: three tied sacks, two below and one on top.',
      sackPile(),
    ),
    handcart: {
      kind: 'free',
      status: 'draft',
      note: 'Handcart, 32x20, base row 18: a plank cart with a heap of apples, pears and greens, two handles down at the left, a prop leg at the right. Variations: B is a fruit barrow (one front wheel, a deep tub of mixed fruit, handles to the right); C is a small second stall with no awning (two posts, a bare pole with hanging herbs, a counter of goods). Pick: A, the plain handcart, because it is a moving thing that suggests traders passing through, and its heap of produce gives the field a colour spot without competing with the stall; B reads the same but smaller, C looks too much like a second shop to stay non-clickable.',
      sprite: handcart().sprite,
      alts: { day: handcart().day },
      variants: { 'B-barrow': CART_B.sprite, 'C-stall': CART_C.sprite },
    },
    'bunting-posts': {
      kind: 'free',
      status: 'draft',
      note: "Bunting posts, 64x24, base row 22: two thin posts (x 0 and x 32, gold-capped) with a rope string sagging between them and pennants in the valley's teal, cream, pink and gold. Tiles sideways: the string leaves the right edge at the post height and joins the next strip's post. The `seam` row shows the join (halves swapped).",
      sprite: BUNTING.built.sprite,
      alts: { day: BUNTING.built.day },
      variants: { seam: BUNTING.seam.sprite },
    },
    'lamp-post': prop(
      'Lamp post, 24x32, base row 27: an iron post and a lantern with a warm stepped pool of light on the grass round its foot (rows 26 to 31). By day the lantern is unlit and the pool is slightly lighter grass.',
      lampPost(),
    ),
    'flower-tub': prop(
      'Flower tub, 12x12, base row 10: a half barrel of pink, gold and cream flowers.',
      flowerTub(),
    ),
    'market-ground': prop(
      'Market ground, 96x28: a trodden market square with an organic dithered edge, two faint cart ruts, pebbles and straw wisps. Lies flat on the grass under the stall and its props.',
      marketGround(),
    ),
    'layout-preview': prop(
      'Suggested layout, 128x64: the stall with the dressing round it (positions in the set notes). A preview only: its colours are reduced to 16 so some tones merge.',
      layoutPreview(),
    ),
  },
};
