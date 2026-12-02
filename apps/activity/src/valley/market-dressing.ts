/**
 * The quiet dressing round the Market's stall (the art library's `valley-market-dressing` set): crates, barrels, sacks, a handcart,
 * bunting, a lamp post, a flower tub and a trodden square under the stall. Nothing here has a plate or a tap. Where each piece stands is
 * measured from the stall's top-left (`DRESSING`, the art session's suggested layout moved clear of the broker's seat, whose bunting
 * and cart stood over it), and a piece that would touch something that must stay clear (the broker, its plate, the stall's target and
 * plate, the builders' corner and its plate) or leave the scene (more than a third of it past a side edge) is left out, so a phone shows fewer pieces than a wide window and
 * nothing is ever covered. Drawn back to front by base row. Pure; scene pixels.
 *
 * The handcart has three drawings (A the plain cart, B a fruit barrow, C a small second stall): one constant, `MARKET_CART`, says which
 * is drawn, for Misa to pick from pictures (the art session's pick is A).
 */
import { VALLEY_MARKET_DRESSING_CONCEPTS } from '../sprites/concepts/valley-market-dressing';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';
import { CORNER } from './builders-corner';
import type { PlaceLayout } from './place-layout';
import { PLATE_ROW_PX } from './place-plates';
import type { SceneGeometry } from './SceneFrame';
import type { Placement } from './valley-art';

/** Which handcart is drawn: `A` the plain handcart (the art session's pick), `B` the fruit barrow, `C` the little second stall. */
export type MarketCart = 'A' | 'B' | 'C';
export const MARKET_CART: MarketCart = 'A';

/** The pieces, by the set's sprite id. */
type Piece =
  | 'crate-stack'
  | 'barrel-pair'
  | 'sack-pile'
  | 'handcart'
  | 'bunting-posts'
  | 'lamp-post'
  | 'flower-tub'
  | 'market-ground';

const SET = VALLEY_MARKET_DRESSING_CONCEPTS.sprites;

const cache = new Map<string, SpriteDef>();

/** The day colours of the keys only the cart's variants draw. */
export const VARIANT_DAY: Readonly<Record<string, string>> = { p: '#e0608c', R: '#d8bc80' };

/** A piece's sprite by day (the set's main palette is night; its `alts.day` recolours the same pixels). The handcart is the `cart` variant. */
export function dressingSprite(piece: Piece, cart: MarketCart = MARKET_CART): SpriteDef {
  const key = piece === 'handcart' ? `handcart-${cart}` : piece;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const c = SET[piece];
  if (c === undefined) throw new Error(`valley-market-dressing has no ${piece}`);
  const variant =
    piece === 'handcart' && cart !== 'A'
      ? c.variants?.[cart === 'B' ? 'B-barrow' : 'C-stall']
      : c.sprite;
  if (variant === undefined) throw new Error(`the handcart has no variant ${cart}`);
  // The cart's day recolour covers the plain cart's keys; the barrow and the little stall also draw pink (`p`) and rope (`R`), whose day
  // colours are the set's own (its `COLOURS` table, `valley-market-dressing.ts`), so they are added here for the two variants.
  const day = c.alts?.['day'];
  const out =
    day === undefined
      ? variant
      : swapPalette(variant, piece === 'handcart' ? { ...VARIANT_DAY, ...day } : day);
  cache.set(key, out);
  return out;
}

interface Spot {
  piece: Piece;
  /** The sprite's top-left from the stall's top-left, scene pixels. */
  x: number;
  y: number;
}

/** The trodden square lies flat under the stall (centred on the stall's base row, as the set's notes say). */
export const GROUND_AT = { x: -18, y: 27 };

/**
 * The dressing (drawn back to front by base row). The left holds the crates and the cart (the cart's right end stops short of the
 * broker's plate), the right the lamp, barrels, the tub and a sack pile; the bunting hangs beyond the broker.
 */
export const DRESSING: readonly Spot[] = [
  { piece: 'crate-stack', x: -30, y: 20 },
  { piece: 'handcart', x: -22, y: 38 },
  { piece: 'lamp-post', x: 68, y: 0 },
  { piece: 'barrel-pair', x: 74, y: 24 },
  { piece: 'flower-tub', x: 63, y: 30 },
  { piece: 'sack-pile', x: 62, y: 44 },
  { piece: 'bunting-posts', x: 52, y: 40 },
];

/** The share of a piece's width that must show for it to be drawn: at least 70%. */
const SHOWN = 0.7;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const touches = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The ground and the pieces for a scene: `ground` goes under the stall, `pieces` over it, back to front. `stall` gives its tap box and
 * the broker's seat, both from the stall's top-left (`market-canvas.ts`).
 */
export function marketDressing(
  g: Pick<SceneGeometry, 'W' | 'H' | 's'>,
  lay: Pick<PlaceLayout, 'box' | 'corner'>,
  stall: { target: Box; broker: { x: number; y: number } },
): { ground: Placement[]; pieces: Placement[] } {
  const { box } = lay;
  const plateRows = Math.ceil(PLATE_ROW_PX / g.s);
  const { target, broker } = stall;
  const avoid: Box[] = [
    // The stall's tap box and the plate that hangs on it.
    { x: target.x, y: target.y - plateRows, w: target.w, h: target.h + plateRows },
    // The broker's box and the widest plate under its feet (120 CSS px).
    { x: broker.x - 12, y: broker.y - 2, w: 16 + 24, h: 16 + plateRows + 4 },
  ];
  if (lay.corner !== null) {
    avoid.push({
      x: lay.corner.x - box.x - 4,
      y: lay.corner.y - box.y - 4,
      w: CORNER.w + 8,
      h: CORNER.h + plateRows + 8,
    });
  }
  // A piece may be cut by a side edge (the trees are) while most of it shows; it never stands below the scene.
  const inView = (x: number, y: number, w: number, h: number): boolean =>
    Math.min(g.W, box.x + x + w) - Math.max(0, box.x + x) >= SHOWN * w &&
    box.y + y >= 0 &&
    box.y + y + h <= g.H;
  const ground = dressingSprite('market-ground');
  const out: { p: Placement; base: number }[] = [];
  for (const spot of DRESSING) {
    const sprite = dressingSprite(spot.piece);
    const w = sprite.rows[0]?.length ?? 0;
    const h = sprite.rows.length;
    if (
      !inView(spot.x, spot.y, w, h) ||
      avoid.some((b) => touches({ x: spot.x, y: spot.y, w, h }, b))
    )
      continue;
    out.push({ p: { sprite, x: box.x + spot.x, y: box.y + spot.y }, base: spot.y + h });
  }
  out.sort((a, b) => a.base - b.base);
  const gw = ground.rows[0]?.length ?? 0;
  return {
    ground: inView(GROUND_AT.x, GROUND_AT.y, gw, ground.rows.length)
      ? [{ sprite: ground, x: box.x + GROUND_AT.x, y: box.y + GROUND_AT.y }]
      : [],
    pieces: out.map((o) => o.p),
  };
}
