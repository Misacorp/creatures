import { describe, expect, it } from 'vitest';
import { COLOURS } from '../sprites/concepts/valley-market-dressing';
import { CORNER } from './builders-corner';
import { BROKER_AT, STALL_BOX, marketFit, marketSceneDraw } from './market-canvas';
import {
  DRESSING,
  MARKET_CART,
  VARIANT_DAY,
  dressingSprite,
  marketDressing,
  type MarketCart,
} from './market-dressing';
import { placeLayout, placeScale } from './place-layout';
import { PLATE_ROW_PX } from './place-plates';
import { sceneGeometry } from './SceneFrame';

/** The windows the scene is checked at (the scene's own area: the HUD and the tray are taken off the page). */
const SIZES: [number, number][] = [
  [360, 600],
  [338, 560],
  [390, 700],
  [390, 780],
  [800, 400],
  [1440, 800],
  [1920, 960],
];

const sceneAt = (w: number, h: number, corner: boolean) => {
  const fit = marketFit(corner);
  const g = sceneGeometry(w, h, placeScale(w, h, fit));
  const lay = placeLayout(g, fit);
  return { g, lay, d: marketDressing(g, lay, { target: STALL_BOX, broker: BROKER_AT }) };
};

const sizeOf = (sprite: { rows: readonly string[] }) => ({
  w: sprite.rows[0]?.length ?? 0,
  h: sprite.rows.length,
});

describe('the Market dressing', () => {
  it('draws the art session’s pick, the plain handcart, unless the switch says otherwise', () => {
    expect(MARKET_CART).toBe('A');
  });

  it('has all three handcarts, in the day palette, and no variant is bigger than the cart’s slot', () => {
    const a = sizeOf(dressingSprite('handcart', 'A'));
    for (const cart of ['A', 'B', 'C'] as MarketCart[]) {
      const sprite = dressingSprite('handcart', cart);
      expect(sprite.rows.length).toBeGreaterThan(0);
      expect(sizeOf(sprite).w).toBeLessThanOrEqual(a.w);
      expect(sizeOf(sprite).h).toBeLessThanOrEqual(a.h);
    }
    // by day: the drawn palette is the set's day recolour, not the night one
    expect(dressingSprite('crate-stack').palette['v']).toBe('#9c6a3c');
  });

  it('keeps the barrow’s and the little stall’s pink and rope in step with the set’s day colours', () => {
    for (const key of ['p', 'R']) {
      expect(VARIANT_DAY[key], key).toBe(COLOURS[key]?.[1]);
    }
    // and the variants draw them in exactly that colour by day
    for (const cart of ['B', 'C'] as MarketCart[]) {
      const palette = dressingSprite('handcart', cart).palette;
      for (const key of ['p', 'R']) {
        if (palette[key] !== undefined)
          expect(palette[key], `${cart} ${key}`).toBe(VARIANT_DAY[key]);
      }
    }
  });

  it('stands every piece clear of the broker, its plate, the stall’s target and the builders’ corner, at every size', () => {
    for (const [w, h] of SIZES) {
      for (const corner of [false, true]) {
        const { g, lay, d } = sceneAt(w, h, corner);
        const plate = Math.ceil(PLATE_ROW_PX / g.s);
        const x0 = lay.box.x;
        const y0 = lay.box.y;
        const keepOut = [
          {
            x: x0 + STALL_BOX.x,
            y: y0 + STALL_BOX.y - plate,
            w: STALL_BOX.w,
            h: STALL_BOX.h + plate,
          },
          // the broker's box and the plate under its feet (a plate is at most 40 scene pixels wide at scale 3, less above)
          { x: x0 + BROKER_AT.x - 12, y: y0 + BROKER_AT.y, w: 40, h: 16 + plate },
          ...(lay.corner === null
            ? []
            : [{ x: lay.corner.x, y: lay.corner.y, w: CORNER.w, h: CORNER.h + plate }]),
        ];
        for (const p of d.pieces) {
          const { w: pw, h: ph } = sizeOf(p.sprite);
          for (const k of keepOut) {
            const over = p.x < k.x + k.w && k.x < p.x + pw && p.y < k.y + k.h && k.y < p.y + ph;
            expect(
              over,
              `${String(w)}x${String(h)} corner ${String(corner)} at ${String(p.x)},${String(p.y)}`,
            ).toBe(false);
          }
          expect(p.y + ph).toBeLessThanOrEqual(g.H);
        }
      }
    }
  });

  it('shows the whole dressing in a wide window and some of it on a phone', () => {
    const wide = sceneAt(1440, 800, false);
    expect(wide.d.pieces).toHaveLength(DRESSING.length);
    expect(wide.d.ground).toHaveLength(1);
    const phone = sceneAt(338, 560, false);
    expect(phone.d.pieces.length).toBeGreaterThan(0);
    expect(phone.d.pieces.length).toBeLessThanOrEqual(wide.d.pieces.length);
  });

  it('is part of the scene, over the grass and under the stall’s scaffolding, and the same every time', () => {
    const { g } = sceneAt(1440, 800, false);
    const a = marketSceneDraw(0, null, true)(g);
    const b = marketSceneDraw(0, null, true)(g);
    expect(a).toEqual(b);
    const lamp = dressingSprite('lamp-post');
    expect(a.some((p) => p.sprite === lamp)).toBe(true);
  });
});
