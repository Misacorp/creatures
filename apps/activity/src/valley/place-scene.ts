/**
 * The ground of a place's scene (the four places that are not open yet: the bonfire, the School, the visitor's
 * stall and the Market), as placements for `SceneFrame`: grass to every edge, the valley's sky (`valley-sky`,
 * tiled sideways, its top row carried up to the top edge) above it, and the place itself (its `valley-glow`
 * sprite) standing in the day light among a few trees. One pixel scale for the whole screen (`g.s`). Pure.
 */
import { VALLEY_SKY_CONCEPTS } from '../sprites/concepts/valley-sky';
import { WORLD_MAP_SPRITE_DATA } from '../sprites/data/world-map-sprites';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';
import { tileFrame } from '../games/art/tiles';
import { TOP_CLEAR, type SceneGeometry } from './SceneFrame';
import { CORNER } from './builders-corner';
import type { PlaceLayout } from './place-layout';
import { sceneScale } from './scale';
import { TILE, type Placement, type Rect } from './valley-art';
import { glowSprite, type MapName } from './valley-places';

/** The `valley-sky` strip's size in its own pixels: it tiles sideways every `SKY_WIDTH`. */
export const SKY_WIDTH = 128;
export const SKY_ROWS = 40;
/** The most rows of one sprite (`MAX_HEIGHT` of `sprite-data`): taller layers are painted in bands. */
const BAND = 64;
/** Scene pixels from the top of the place's art to the sky strip's bottom row (the grass): the hills end behind the place. */
export const SKY_BELOW_ART_TOP = 14;
/** Scene pixels from the top of the scene's clear zone to the top of the place's art. */
const ART_TOP = 20;

const SCALE_MIN = 3;
const SCALE_MAX = 6;
/** The most the art fills of a scene's width. */
const FILL = 0.85;
/** CSS px a scene keeps under the art for the pinned line and some grass. */
const BELOW_ART_CSS = 120;

let sky: SpriteDef | undefined;

/** The sky by day: the set's main palette is night, its `alts.day` is the recolour. Cached. */
export function skySprite(): SpriteDef {
  if (sky !== undefined) return sky;
  const concept = VALLEY_SKY_CONCEPTS.sprites['valley'];
  if (concept === undefined) throw new Error('valley-sky has no valley sprite');
  const day = concept.alts?.['day'];
  sky = day === undefined ? concept.sprite : swapPalette(concept.sprite, day);
  return sky;
}

const topCache = new Map<string, SpriteDef>();

/** The strip's top row repeated `rows` times, `SKY_WIDTH` wide: the sky carried upward to the scene's top edge. */
function skyTop(strip: SpriteDef, rows: number): SpriteDef {
  const key = `${String(rows)}|${strip.rows[0] ?? ''}`;
  let hit = topCache.get(key);
  if (hit === undefined) {
    hit = { palette: strip.palette, rows: Array.from({ length: rows }, () => strip.rows[0] ?? '') };
    topCache.set(key, hit);
  }
  return hit;
}

/** The left edges of the strip's copies across a scene `width` wide: one copy centred, the rest beside it. */
export function skyColumns(width: number, cx: number): number[] {
  const first = cx - SKY_WIDTH / 2;
  let x = first - Math.ceil(first / SKY_WIDTH) * SKY_WIDTH;
  const out: number[] = [];
  for (; x < width; x += SKY_WIDTH) out.push(x);
  return out;
}

/** Where the strip's top-left row stands: its last row (the grass) is `SKY_BELOW_ART_TOP` under the art's top. */
export function skyTopRow(g: SceneGeometry, artTop: number = ART_TOP): number {
  return g.top + artTop + SKY_BELOW_ART_TOP - SKY_ROWS;
}

/** The sky: the strip tiled sideways edge to edge at the scene's scale, its top row carried up to the top edge. */
export function skyBackdrop(g: SceneGeometry, artTop: number = ART_TOP): Placement[] {
  const strip = skySprite();
  const y = skyTopRow(g, artTop);
  const out: Placement[] = [];
  for (const x of skyColumns(g.W, g.cx)) {
    // The carried-up rows go in bands of at most `BAND` rows (a sprite is at most 64 tall, a tall scene has more sky than that).
    for (let top = 0; top < y; top += BAND) {
      out.push({ sprite: skyTop(strip, Math.min(BAND, y - top)), x, y: top });
    }
    out.push({ sprite: strip, x, y });
  }
  return out;
}

/** A place's art size in its own pixels. */
export function artSize(name: MapName): { width: number; height: number } {
  const sprite = glowSprite(name);
  return { width: sprite.rows[0]?.length ?? 0, height: sprite.rows.length };
}

/**
 * The one pixel scale of a place's scene: the largest whole number (3 to 6) at which the art fills about three
 * quarters of the scene's width (never over 85 percent) and the art and the pinned line still fit its height.
 */
export function placeScale(width: number, height: number, name: MapName): number {
  const art = artSize(name);
  let s = Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round((0.75 * width) / art.width)));
  while (s > SCALE_MIN && art.width * s > FILL * width) s -= 1;
  const fits = (n: number): boolean =>
    (Math.ceil(TOP_CLEAR / n) + ART_TOP + art.height) * n + BELOW_ART_CSS <= height;
  while (s > SCALE_MIN && !fits(s)) s -= 1;
  return s;
}

/** The grass of a scene (the valley map's day grass) to every edge. */
export function grassTo(g: SceneGeometry): Placement[] {
  const grass = tileFrame('grass');
  const out: Placement[] = [];
  for (let row = 0; row < g.H; row += TILE) {
    for (let col = 0; col < g.W; col += TILE) out.push({ sprite: grass, x: col, y: row });
  }
  return out;
}

/** A sprite standing with its feet (its lowest row) on scene row `base`. */
function standing(sprite: SpriteDef, x: number, base: number): Placement {
  return { sprite, x, y: base - sprite.rows.length };
}

/**
 * The trees, a bush and flowers round a place's art at (`x`, `y`) in scene pixels. Every tree stands on the grass: its
 * base on the grass line (where the hills end, `SKY_BELOW_ART_TOP` under the art's top) or in front of it, never on
 * the hills band, where it would hang in the air (Misa, 2026-11-11).
 */
export function treesAround(
  x: number,
  y: number,
  art: { width: number; height: number },
): Placement[] {
  const wm = WORLD_MAP_SPRITE_DATA;
  const below = y + art.height;
  const grass = y + SKY_BELOW_ART_TOP;
  return [
    standing(wm.smallPine, x - 30, grass + 4),
    { sprite: wm.bush, x: x - 18, y: below - 14 },
    standing(wm.smallTree, x + art.width + 14, grass + 8),
    { sprite: wm.flowers, x: x + art.width + 4, y: below - 10 },
    standing(wm.smallTree, x - 70, grass + 22),
    standing(wm.smallPine, x + art.width + 52, grass + 29),
  ];
}

/** Where a place's art stands in its full-screen scene (scene pixels). */
export function placeArtBox(g: SceneGeometry, name: MapName): ArtBox {
  const art = artSize(name);
  return { x: g.cx - Math.floor(art.width / 2), y: g.top + ART_TOP, ...art };
}

/** The scene: grass everywhere (the valley map's day grass), the sky, the place in the middle, a few trees. */
export function placeSceneDraw(name: MapName) {
  return (g: SceneGeometry): Placement[] => {
    const art = artSize(name);
    const { x, y } = placeArtBox(g, name);
    return [
      ...grassTo(g),
      ...skyBackdrop(g),
      ...treesAround(x, y, art),
      { sprite: glowSprite(name), x, y },
    ];
  };
}

// --- The band: a place's scene above today's page ---

/** The scene's height in scene pixels: the sky, the place's art and the row of creatures in front of it. */
export const BAND_ROWS = 96;
/** Scene pixels from the clear zone's bottom to the top of the place's art in a band. */
const BAND_ART_TOP = 8;

/** A band's one pixel scale: 3 on a phone, 4 from 700 px wide (the same as every scene). */
export function bandScale(width: number): number {
  return sceneScale(width);
}

/** Scene pixels the arena's boss stands beyond the art's right edge (it overlaps the art by 6 and is 24 wide). */
export const BOSS_ASIDE = 18;

export interface ArtBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where a place's art stands in a band (scene pixels). `aside`: scene pixels something stands beyond the art's right edge
 * (the arena's boss); the art moves left by half of it, so the two together are centred and neither is tight to a frame edge.
 */
export function bandArtBox(g: SceneGeometry, name: MapName, aside = 0): ArtBox {
  const art = artSize(name);
  return {
    x: g.cx - Math.floor(art.width / 2) - Math.floor(aside / 2),
    y: g.top + BAND_ART_TOP,
    ...art,
  };
}

/**
 * The band's scene: as `placeSceneDraw`, the art higher up to leave the creatures room in front, plus `extra` over it.
 */
export function bandSceneDraw(name: MapName, extra?: (box: ArtBox) => Placement[], aside = 0) {
  return (g: SceneGeometry): Placement[] => {
    const box = bandArtBox(g, name, aside);
    return [
      ...grassTo(g),
      ...skyBackdrop(g, BAND_ART_TOP),
      ...treesAround(box.x, box.y, box),
      { sprite: glowSprite(name), x: box.x, y: box.y },
      ...(extra?.(box) ?? []),
    ];
  };
}

// --- The ground of a place with a builders' corner ---

/** Scene pixels each side of the working area that stay free of dressing, so nothing quiet crowds a seat or the corner. */
export const CLUSTER_PAD = 14;

type Dressing = 'smallPine' | 'smallTree' | 'bush' | 'flowers' | 'rock';

/**
 * Rows of dressing, back to front: where each stands (`from`: scene pixels under the grass line, or under the art's bottom edge), how far
 * apart its pieces are, where the first stands past the working area, and what comes in turn. Trees stand on the grass line or just in
 * front of it, never on the hills; low pieces fill the meadow down to the bottom edge.
 */
const ROWS: readonly {
  at: 'grass' | 'art';
  from: number;
  step: number;
  phase: number;
  kinds: readonly Dressing[];
}[] = [
  { at: 'grass', from: 6, step: 34, phase: 0, kinds: ['smallPine', 'smallTree', 'smallPine'] },
  { at: 'grass', from: 26, step: 44, phase: 15, kinds: ['smallTree', 'smallPine'] },
  { at: 'art', from: 8, step: 30, phase: 9, kinds: ['bush', 'flowers', 'rock', 'flowers'] },
  { at: 'art', from: 42, step: 38, phase: 22, kinds: ['flowers', 'rock', 'bush'] },
  { at: 'art', from: 76, step: 50, phase: 4, kinds: ['smallTree', 'bush', 'flowers'] },
];

/** One sprite's width in its own pixels. */
function widthOf(sprite: SpriteDef): number {
  return sprite.rows[0]?.length ?? 0;
}

/**
 * The quiet pieces at the edges of a scene `g.W` wide, past the working area's `extent` (and `CLUSTER_PAD` more) each side, back to
 * front (drawn in this order). The right side starts one piece along so the two sides do not mirror. Nothing here is clickable.
 */
export function edgeDressing(
  g: Pick<SceneGeometry, 'W' | 'H'>,
  box: ArtBox,
  extent: { left: number; right: number },
): Placement[] {
  const wm = WORLD_MAP_SPRITE_DATA;
  const grass = box.y + SKY_BELOW_ART_TOP;
  const out: (Placement & { base: number })[] = [];
  for (const row of ROWS) {
    const base = row.at === 'grass' ? grass + row.from : box.y + box.height + row.from;
    // A piece's feet are on `base`; one that would stand below the scene is left out.
    if (!(base < g.H)) continue;
    for (const side of [-1, 1] as const) {
      for (let k = 0; ; k += 1) {
        const kind = row.kinds[(k + (side === 1 ? 1 : 0)) % row.kinds.length] ?? 'bush';
        const sprite = wm[kind];
        const reach = CLUSTER_PAD + row.phase + k * row.step;
        const x =
          side === -1
            ? Math.round(extent.left - reach - widthOf(sprite))
            : Math.round(extent.right + reach);
        // Written so a scene with no size (NaN) ends the row instead of looping.
        if (!(x + widthOf(sprite) > 0 && x < g.W)) break;
        out.push({ sprite, x, y: base - sprite.rows.length, base });
      }
    }
  }
  return out.sort((a, b) => a.base - b.base).map(({ sprite, x, y }) => ({ sprite, x, y }));
}

/**
 * The trees round a place's art (`treesAround`), left off the builders' corner's side while the corner stands beside the art (a tree
 * behind the table would hide it). `'art'` stands them round the art's own box; `'ring'` round the working area's ring (`lay.ring`),
 * for a place whose creatures reach past its art (the grand hearth's outer seats reach 26 pixels past it).
 */
export function groundTrees(lay: PlaceLayout, trees: 'art' | 'ring'): Placement[] {
  const { box, ring } = lay;
  const all =
    trees === 'art'
      ? treesAround(box.x, box.y, box)
      : treesAround(ring.left + 4, box.y, {
          width: ring.right - ring.left - 4,
          height: box.height,
        });
  return lay.mode === 'beside' ? all.filter((p) => p.x < box.x + box.width) : all;
}

/**
 * The ground of a place's scene, back to front: grass to every edge, the sky above it, the quiet dressing at the edges of a wide window
 * (past the working area and the corner), and the trees round the place (`groundTrees`). The place's art, its corner and what stands
 * on them are drawn over it.
 */
export function placeGround(
  g: SceneGeometry,
  lay: PlaceLayout,
  opts: { trees: 'art' | 'ring' },
): Placement[] {
  return [
    ...grassTo(g),
    ...skyBackdrop(g, lay.box.y - g.top),
    ...edgeDressing(g, lay.box, lay.extent),
    ...groundTrees(lay, opts.trees),
  ];
}

/**
 * What a creature may not stand over, in scene pixels: the `pieces` placed (trees, dressing), the builders' corner `at` (with its
 * helper spot) while there is one, and the place's own `solids` (the fire's flames and stones, say).
 */
export function blocksOf(
  pieces: readonly Placement[],
  at: { x: number; y: number } | null,
  solids: readonly Rect[] = [],
): Rect[] {
  const out: Rect[] = pieces.map((p) => ({
    x: p.x,
    y: p.y,
    width: widthOf(p.sprite),
    height: p.sprite.rows.length,
  }));
  out.push(...solids);
  if (at !== null) out.push({ x: at.x, y: at.y, width: CORNER.w, height: CORNER.h });
  return out;
}

/** What a creature may not stand over in a place's ground (`placeGround`'s trees and dressing, the corner, the `solids`). */
export function groundBlocks(
  g: Pick<SceneGeometry, 'W' | 'H'>,
  lay: PlaceLayout,
  opts: { trees: 'art' | 'ring'; solids?: readonly Rect[] },
): Rect[] {
  return blocksOf(
    [...groundTrees(lay, opts.trees), ...edgeDressing(g, lay.box, lay.extent)],
    lay.corner,
    opts.solids,
  );
}
