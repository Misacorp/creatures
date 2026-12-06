/**
 * The Forge while it is being built, concept art (not in the game): what the valley map shows on the Forge's spot
 * during construction, in place of the finished sprite. Same 56x60 canvas and base row 51 as the five Forge levels
 * (`valley-levels-forge`). Same glow look: ink outline, night is the main palette and `alts.day` recolours the same
 * pixels. The timber and rope are the shipped scaffolding's colours (`valley/scaffold.ts`): pale poles with an ink edge,
 * boards, a darker brace, rope lashings. The forge is cold: no fire, no ember glow, at most a faint grey ash.
 */
import type { SpriteDef } from '../sprite-data';
import { VALLEY_GLOW_CONCEPTS } from './valley-glow';
import type { ConceptSet } from './index';

const W = 56;
const H = 60;

type Grid = string[][];
type Built = { sprite: SpriteDef; day: Record<string, string> };

/** Night and day colour of every key a drawing may use. */
const COLOURS: Record<string, readonly [string, string]> = {
  k: ['#0d0a1a', '#0d0a1a'],
  // the shipped scaffolding's timber and rope (valley/scaffold.ts)
  w: ['#e6c98c', '#e6c98c'],
  p: ['#b08850', '#b08850'],
  q: ['#7a5636', '#7a5636'],
  r: ['#c9a66b', '#c9a66b'],
  // fieldstone as in the level 1 Forge (valley-tiers), a light face and a shaded side
  F: ['#5a6290', '#a5a2ae'],
  H: ['#7a82b0', '#c4c0cc'],
  G: ['#454b78', '#8a8896'],
  // cold ash
  a: ['#8a8a96', '#7a7a80'],
  // canvas sheets: cloth and fold shade
  c: ['#b8b0a0', '#f4eedc'],
  C: ['#6a6478', '#cdbf9c'],
};

const blank = (): Grid => Array.from({ length: H }, () => Array.from({ length: W }, () => '.'));
const px = (g: Grid, x: number, y: number, c: string): void => {
  if (x >= 0 && x < W && y >= 0 && y < H) (g[y] as string[])[x] = c;
};
const at = (g: Grid, x: number, y: number): string => g[y]?.[x] ?? '.';
const rect = (g: Grid, x: number, y: number, w: number, h: number, c: string): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(g, x + i, y + j, c);
};
/** Paint `layer` over `g` (every non-empty cell). */
const over = (g: Grid, layer: Grid): void => {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = at(layer, x, y);
      if (c !== '.') px(g, x, y, c);
    }
};
/** Ink round every drawn cell of a layer (its empty neighbours become k). */
function outline(layer: Grid): void {
  const edge: [number, number][] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (
        at(layer, x, y) === '.' &&
        (at(layer, x - 1, y) !== '.' ||
          at(layer, x + 1, y) !== '.' ||
          at(layer, x, y - 1) !== '.' ||
          at(layer, x, y + 1) !== '.')
      )
        edge.push([x, y]);
  for (const [x, y] of edge) px(layer, x, y, 'k');
}
/** Cut and laid stone: face colour, a light top-left pixel per stone, a shaded right edge, ink joints every `course` rows. */
function masonry(g: Grid, x: number, y: number, w: number, h: number, course = 4): void {
  rect(g, x, y, w, h, 'F');
  for (let j = 0; j < h; j++) {
    const row = Math.floor(j / course);
    if (j % course === course - 1) rect(g, x, y + j, w, 1, 'k');
    else {
      const off = (row % 2) * 3;
      for (let i = off + 4; i < w; i += 6) px(g, x + i, y + j, 'k');
      if (j % course === 0) for (let i = off; i < w; i += 6) px(g, x + i + 1, y + j, 'H');
    }
  }
  for (let j = 0; j < h; j++) if (j % course !== course - 1) px(g, x + w - 1, y + j, 'G');
}

// ---- the scaffold, in scaffold.ts's look
/** A pole 4 wide with an ink edge and a pale face, from row y0 down to base row y1. */
function pole(g: Grid, x: number, y0: number, y1: number): void {
  rect(g, x, y0, 4, y1 - y0 + 1, 'k');
  rect(g, x + 1, y0, 2, y1 - y0, 'w');
}
/** A board 5 tall from x0 to x1: ink above and below, a pale face, a darker lower edge. */
function board(g: Grid, x0: number, x1: number, y: number): void {
  rect(g, x0, y, x1 - x0 + 1, 5, 'k');
  rect(g, x0 + 1, y + 1, x1 - x0 - 1, 2, 'w');
  rect(g, x0 + 1, y + 3, x1 - x0 - 1, 1, 'p');
}
/** A rope lashing round a pole at a board: two turns and a hanging tail. */
function lash(g: Grid, x: number, y: number, tail = 1): void {
  rect(g, x, y + 1, 4, 1, 'r');
  rect(g, x, y + 2, 4, 1, 'q');
  px(g, x + 1, y + 3, 'r');
  px(g, x + 2, y + 3, 'r');
  const tx = tail > 0 ? x + 4 : x - 1;
  px(g, tx, y + 1, 'r');
  px(g, tx, y + 2, 'r');
  px(g, tx, y + 3, 'q');
}
/** A brace in the darker timber from (x0, y0) to (x1, y1). */
function brace(g: Grid, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.abs(x1 - x0);
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 > x0 ? i : -i);
    const y = y0 + Math.round(((y1 - y0) * i) / Math.max(1, n));
    px(g, x, y, 'q');
    px(g, x, y + 1, 'k');
  }
}
/** A loose plank lying on the ground, 4 tall, bottom on row 51. */
function plank(g: Grid, x0: number, x1: number): void {
  rect(g, x0, 48, x1 - x0 + 1, 4, 'k');
  rect(g, x0 + 1, 49, x1 - x0 - 1, 1, 'w');
  rect(g, x0 + 1, 50, x1 - x0 - 1, 1, 'p');
}
/** A cut block, 6 wide and 4 tall, top-left at x, y. */
function block(g: Grid, x: number, y: number): void {
  const l = blank();
  rect(l, x, y, 6, 4, 'F');
  rect(l, x, y, 5, 1, 'H');
  rect(l, x + 5, y, 1, 4, 'G');
  rect(l, x, y + 3, 6, 1, 'G');
  outline(l);
  over(g, l);
}

/** The palette of the keys a grid really uses (at most 16), night and day. */
function finish(g: Grid, base?: Built): Built {
  const used = new Set(g.flat());
  used.delete('.');
  const palette: Record<string, string> = {};
  const day: Record<string, string> = {};
  for (const key of used) {
    const own = COLOURS[key];
    const night = base?.sprite.palette[key] ?? own?.[0];
    const dayC = base?.day[key] ?? own?.[1];
    if (night === undefined || dayC === undefined) throw new Error(`no colour for key "${key}"`);
    palette[key] = night;
    day[key] = dayC;
  }
  return { sprite: { palette, rows: g.map((r) => r.join('')) }, day };
}
// ---------------------------------------------------------------- A: the hearth rising
function hearthRising(): Built {
  const g = blank();
  const stone = blank();
  // the chimney stump: narrow, rising from the hearth, its top ragged where the masons stopped
  masonry(stone, 28, 12, 11, 22);
  for (const [x, y] of [
    [28, 12],
    [29, 12],
    [28, 13],
    [37, 12],
    [38, 12],
    [38, 13],
    [38, 14],
    [36, 12],
  ] as const)
    px(stone, x, y, '.');
  // the hearth: a wide stone body with the mouth open and dark
  masonry(stone, 20, 30, 22, 21);
  // the partial wall to the right, its top stepped and uneven
  masonry(stone, 41, 39, 8, 12);
  [0, 1, 2, 6, 7].forEach((i) => {
    const cut = i < 3 ? 2 : 3;
    rect(stone, 41 + i, 39, 1, cut, '.');
  });
  // the hearth mouth, an arch, left open
  rect(stone, 27, 41, 9, 10, 'k');
  rect(stone, 28, 40, 7, 1, 'k');
  rect(stone, 29, 39, 5, 1, 'k');
  outline(stone);
  over(g, stone);
  // the ash on the hearth floor, grey and faint
  for (const [x, y] of [
    [28, 50],
    [30, 49],
    [31, 50],
    [33, 50],
    [34, 49],
    [29, 51],
    [32, 51],
  ] as const)
    px(g, x, y, 'a');
  // the stack of cut stones and a plank at the foot
  block(g, 9, 48);
  block(g, 15, 48);
  block(g, 12, 44);
  plank(g, 31, 48);
  // the scaffolding: two poles, two boards, braces, lashings
  const P1 = 5;
  const P2 = 49;
  brace(g, 9, 32, 17, 25);
  brace(g, 48, 32, 40, 25);
  brace(g, 9, 47, 17, 39);
  pole(g, P1, 10, 51);
  pole(g, P2, 10, 51);
  board(g, 4, 54, 33);
  board(g, 4, 54, 21);
  for (const y of [33, 21]) {
    lash(g, P1, y, 1);
    lash(g, P2, y, 0);
  }
  lash(g, P1, 43, 1);
  lash(g, P2, 43, 0);
  return finish(g);
}

const A = hearthRising();

export const VALLEY_FORGE_BUILDING_CONCEPTS: ConceptSet = {
  id: 'valley-forge-building',
  title: 'The Forge, being built',
  requested:
    '2026-12-01 (overnight audit, via the release coordinator): the Forge shows nothing while being built; draw it under construction.',
  status: 'draft',
  notes: [
    'Shown on the valley map in place of the Forge sprite while a build or upgrade is under way: 56x60, the same canvas as valley-levels-forge, art standing on base row 51. The game replaces the Forge sprite with this one for the duration of the build.',
    'Timber and rope are the shipped scaffolding colours (valley/scaffold.ts): pale poles with an ink edge, boards with a darker lower edge, rope lashings. Stone is the level 1 fieldstone. Night is the main palette, alts.day recolours the same pixels. At most 16 colours each.',
    'The forge is cold while it is built: no fire and no ember glow, only a little grey ash in the hearth.',
    "Used in the game (2026-12-02): the valley map draws it in the Forge's place while the Forge's project is building (`valley/forge-building-art.ts`, feet level with the Forge's sprite). Settled 2026-12-06: this drawing is the only one (the two other looks were removed).",
    'Pick (settled 2026-12-06): the hearth rising: it says "a forge is being built here" at a glance (stone, chimney stump, scaffold, stones at the foot) and fits a first build, which is the common case.',
  ],
  ...(VALLEY_GLOW_CONCEPTS.backdrop === undefined
    ? {}
    : { backdrop: VALLEY_GLOW_CONCEPTS.backdrop }),
  sprites: {
    'forge-building': {
      kind: 'free',
      status: 'draft',
      note: 'The forge half built, 56x60, base row 51: a cold stone hearth with its mouth open and a little ash, a chimney stump rising ragged, a partial wall stepped up on the right, timber scaffolding with rope lashings round it, a stack of cut stones and a plank at its foot. Variations: B-new-wing is the finished level 1 forge with a scaffolded new wing on the right (an upgrade); C-wrapped is the frame wrapped in canvas sheets tied with rope, the chimney top peeking out. Each variant has a `-day` version. Pick: A, because it reads as a forge in the making at 1x without needing the old look to compare with; B suits an upgrade but is busier and its wing is only 10 px wide; C reads as a tent.',
      sprite: A.sprite,
      alts: { day: A.day },
    },
  },
};
