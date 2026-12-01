import { describe, expect, it } from 'vitest';
import { homeInput } from '../workbench/home-sample';
import { CORNER } from './builders-corner';
import { withCommons } from './commons-sample';
import { GROUND_MARGIN } from './bonfire-cast';
import {
  MAX_AT_GATE,
  SIGN_SIZE,
  paddockBlocks,
  paddockFit,
  paddockSceneDraw,
  signBox,
  underFront,
  gateSpots,
  gateTarget,
  paddockLayout,
  roamersOf,
  whereLine,
  yardFits,
  yardFor,
  PADDOCK_EVERYONE,
  PADDOCK_HAS_ROW,
  PADDOCK_VARIATION,
} from './paddock-canvas';
import { CREATURE_PX } from './place-cast';
import { groundArea } from './place-ground';
import { SCALE, modeFor, placeScale } from './place-layout';
import { PLATE_ROW_PX, plateGap, standBounds } from './place-plates';
import { artSize } from './place-scene';
import { crowdSlots } from './valley-logic';
import { startSlot } from './use-roamers';
import { sampleValley } from './signpost-sample';
import { sceneGeometry } from './SceneFrame';

const SIZES: [number, number][] = [
  [360, 600],
  [390, 700],
  [390, 780],
  [390, 844],
  [412, 780],
  [700, 600],
  [1100, 700],
  [1100, 780],
  [1440, 800],
  [1920, 1000],
];

const geometry = (width: number, height: number, corner: boolean) =>
  sceneGeometry(width, height, placeScale(width, height, paddockFit(corner)));

const each = (check: (w: number, h: number, corner: boolean) => void): void => {
  for (const [w, h] of SIZES) for (const corner of [false, true]) check(w, h, corner);
};

/** Whether a creature with its top-left at (`x`, `y`) stands over a box. */
const over = (
  at: { x: number; y: number },
  r: { x: number; y: number; width: number; height: number },
): boolean =>
  at.x > r.x - CREATURE_PX &&
  at.x < r.x + r.width &&
  at.y > r.y - CREATURE_PX &&
  at.y < r.y + r.height;

describe('the Paddock canvas: the yard is ground (never the sky, never over a tree)', () => {
  it('lies inside the scene, on the ground below the horizon, inside the working area, above the sign and clear of a corner', () => {
    each((w, h, corner) => {
      const g = geometry(w, h, corner);
      const lay = paddockLayout(g, corner);
      const bounds = standBounds(g);
      const yard = yardFor(g, lay);
      const name = `${String(w)}x${String(h)} ${corner ? 'corner' : 'no corner'}`;
      expect(yard.x, name).toBeGreaterThanOrEqual(bounds.x);
      expect(yard.x + yard.width, name).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(yard.x, name).toBeGreaterThanOrEqual(lay.ring.left);
      expect(yard.x + yard.width - 1 + CREATURE_PX, name).toBeLessThanOrEqual(lay.ring.right);
      // Feet at least `GROUND_MARGIN` under the horizon: never above it.
      expect(yard.y + CREATURE_PX, name).toBeGreaterThanOrEqual(lay.horizon + GROUND_MARGIN);
      expect(yard.y, name).toBeGreaterThanOrEqual(groundArea(g, lay.horizon).y);
      expect(signBox(g, lay).y, name).toBeGreaterThan(yard.y + yard.height);
      if (lay.mode === 'beside' && lay.corner !== null) {
        expect(yard.x + yard.width, name).toBeLessThanOrEqual(lay.corner.x - CREATURE_PX);
      }
      if (lay.mode === 'below' && lay.corner !== null) {
        expect(yard.y + yard.height + CREATURE_PX, name).toBeLessThanOrEqual(lay.corner.y);
      }
    });
  });

  it('is clear of every tree, bush, rock, flower, the corner and the sign: a roamer is never over one', () => {
    each((w, h, corner) => {
      const g = geometry(w, h, corner);
      const lay = paddockLayout(g, corner);
      const blocks = paddockBlocks(g, lay);
      // With newcomers at the gate the yard is cut short; without, it runs to the working area's edge.
      for (const stop of [Infinity, lay.box.x + 62 - CREATURE_PX + 1]) {
        const yard = yardFor(g, lay, stop);
        for (let y = yard.y; y < yard.y + yard.height; y += 2) {
          for (let x = yard.x; x < yard.x + yard.width; x += 2) {
            for (const r of blocks) {
              expect(
                over({ x, y }, r),
                `${String(w)}x${String(h)} ${corner ? 'corner' : 'no corner'}: over a block at ${String(x)},${String(y)}`,
              ).toBe(false);
            }
          }
        }
      }
    });
  });

  it('puts the roamers below the rails, and spreads them over the yard’s columns', () => {
    each((w, h, corner) => {
      const g = geometry(w, h, corner);
      const lay = paddockLayout(g, corner);
      const yard = yardFor(g, lay);
      // The whole creature is under the art's lowest rail (row 37).
      expect(yard.y, `${String(w)}x${String(h)}`).toBeGreaterThanOrEqual(lay.box.y + 38);
    });
    const slots = crowdSlots({ x: 0, y: 0, width: 60, height: 40 }, { x: 15, y: 18 });
    const three = [0, 1, 2].map((i) => startSlot(slots, i, 3));
    expect(new Set(three.map((p) => p?.x)).size).toBe(3);
  });

  it('keeps room for some creatures at every size, and the rest are "+N more"', () => {
    each((w, h, corner) => {
      const g = geometry(w, h, corner);
      const yard = yardFor(g, paddockLayout(g, corner));
      expect(yardFits(yard, plateGap(g.s)), `${String(w)}x${String(h)}`).toBeGreaterThanOrEqual(2);
    });
  });

  it('never lets two roamers’ name plates intersect (a plate is reserved at its full 120 px), at 390, 412 and 1100', () => {
    for (const [w, h] of [
      [390, 844],
      [412, 780],
      [1100, 800],
    ] as const) {
      for (const corner of [false, true]) {
        const g = geometry(w, h, corner);
        const yard = yardFor(g, paddockLayout(g, corner));
        const gap = plateGap(g.s);
        const slots = crowdSlots(yard, gap);
        // The plate: as wide as it can be, centred under the creature's feet, a row high.
        const plate = (at: { x: number; y: number }) => ({
          left: at.x + CREATURE_PX / 2 - Math.ceil(120 / g.s) / 2,
          right: at.x + CREATURE_PX / 2 + Math.ceil(120 / g.s) / 2,
          top: at.y + CREATURE_PX + 1,
          bottom: at.y + CREATURE_PX + 1 + Math.ceil(PLATE_ROW_PX / g.s),
        });
        for (const [i, a] of slots.entries()) {
          for (const b of slots.slice(i + 1)) {
            const p = plate(a);
            const q = plate(b);
            const apart =
              p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top;
            expect(
              apart,
              `${String(w)}x${String(h)}: plates at ${String(a.x)},${String(a.y)} and ${String(b.x)},${String(b.y)}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it('has one switch for the creature row, and the default is variation A (the row)', () => {
    expect(PADDOCK_VARIATION).toBe('A');
    expect(PADDOCK_HAS_ROW).toBe(true);
  });

  it('has one switch for the left drawer (U22), and the default is A (the list of everyone, as the Bonfire’s)', () => {
    expect(PADDOCK_EVERYONE).toBe('A');
  });
});

describe('the Paddock canvas: the scale', () => {
  it('is a whole number from the phone’s to the biggest, and a taller window never gets a smaller one', () => {
    each((w, h, corner) => {
      const s = placeScale(w, h, paddockFit(corner));
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(SCALE.min);
      expect(s).toBeLessThanOrEqual(SCALE.max);
      expect(placeScale(w, h + 300, paddockFit(corner))).toBeGreaterThanOrEqual(s);
    });
  });

  it('fills a laptop, and a phone shows the rails and the gate at a scale of 4 (no band of bare grass at 3)', () => {
    expect(placeScale(1440, 800, paddockFit(false))).toBeGreaterThanOrEqual(6);
    expect(placeScale(1100, 780, paddockFit(true))).toBeGreaterThanOrEqual(5);
    expect(placeScale(390, 844, paddockFit(false))).toBeGreaterThanOrEqual(4);
    expect(placeScale(412, 780, paddockFit(false))).toBeGreaterThanOrEqual(4);
  });

  it('the corner goes beside the yard on a wide window and under it on a phone', () => {
    expect(modeFor(98, paddockFit(true))).toBe('below');
    expect(modeFor(300, paddockFit(true))).toBe('beside');
    expect(modeFor(98, paddockFit(false))).toBe('none');
    expect(modeFor(500, paddockFit(false))).toBe('none');
  });
});

describe('the Paddock canvas: the layout', () => {
  it('keeps the art, the gate and the corner inside the scene, the corner clear of the yard', () => {
    each((w, h, corner) => {
      const g = geometry(w, h, corner);
      const lay = paddockLayout(g, corner);
      const name = `${String(w)}x${String(h)} ${corner ? 'corner' : 'no corner'}`;
      expect(lay.mode === 'none', name).toBe(!corner);
      expect(lay.box.y, name).toBeGreaterThanOrEqual(0);
      const yard = yardFor(g, lay);
      expect(yard.y + yard.height + CREATURE_PX + underFront(g.s), name).toBeLessThanOrEqual(g.H);
      // The gate's newcomers stand on the scene.
      const gate = gateTarget();
      expect(lay.box.x + gate.x + gate.w, name).toBeLessThanOrEqual(g.W);
      if (lay.corner === null) return;
      if (g.s > SCALE.min) {
        expect(lay.corner.x, name).toBeGreaterThanOrEqual(0);
        expect(lay.corner.x + CORNER.w, name).toBeLessThanOrEqual(g.W);
      }
      expect(lay.corner.y + CORNER.feet + Math.ceil(PLATE_ROW_PX / g.s), name).toBeLessThanOrEqual(
        g.H,
      );
      if (lay.mode === 'below') {
        expect(lay.corner.y, name).toBeGreaterThanOrEqual(yard.y + yard.height + CREATURE_PX);
      } else {
        expect(lay.corner.x, name).toBeGreaterThan(lay.box.x + gate.x + gate.w - 4);
      }
    });
  });

  it('is the same for the same window every time, and centres the working area', () => {
    const g = geometry(1440, 800, true);
    const one = paddockLayout(g, true);
    expect(paddockLayout(g, true)).toEqual(one);
    const mid = (one.extent.left + one.extent.right) / 2;
    expect(Math.abs(mid - g.cx)).toBeLessThanOrEqual(CORNER.w / 2 + 10);
  });

  it('stands the rails on the one shared horizon, and gives a taller window’s spare height to the yard', () => {
    const short = geometry(390, 700, false);
    const tall = geometry(390, 900, false);
    const a = yardFor(short, paddockLayout(short, false));
    const b = yardFor(tall, paddockLayout(tall, false));
    expect(b.height).toBeGreaterThan(a.height);
    expect(paddockLayout(tall, false).horizon).toBe(Math.round(tall.H * 0.3));
  });

  it('puts the gate sign (the "Creatures" button) under the yard’s front row, inside the scene, above the corner, and the sign is the prop’s whole box', () => {
    each((w, h, corner) => {
      const g = geometry(w, h, corner);
      const lay = paddockLayout(g, corner);
      const yard = yardFor(g, lay);
      const sign = signBox(g, lay);
      expect(sign).toMatchObject({ w: 16, h: 16 });
      expect(SIGN_SIZE).toEqual({ width: 16, height: 16 });
      // Under the front row's feet and its plates: no roamer stands on it.
      expect(sign.y).toBeGreaterThanOrEqual(
        yard.y + yard.height + CREATURE_PX + Math.ceil(PLATE_ROW_PX / g.s),
      );
      // The sign and its plate are inside the scene and above the corner.
      const end = sign.y + sign.h + Math.ceil(PLATE_ROW_PX / g.s);
      expect(end).toBeLessThanOrEqual(g.H);
      if (lay.mode === 'below' && lay.corner !== null)
        expect(end).toBeLessThanOrEqual(lay.corner.y);
      // The sign is inside the working area's width, so it never stands under the gate's newcomers or the corner.
      expect(sign.x).toBeGreaterThanOrEqual(lay.ring.left);
      expect(sign.x + sign.w).toBeLessThanOrEqual(lay.ring.right);
    });
  });

  it('draws the sign in the scene at the sign’s box', () => {
    const g = geometry(390, 844, false);
    const lay = paddockLayout(g, false);
    const sign = signBox(g, lay);
    const placed = paddockSceneDraw(0, null)(g).filter((p) => p.x === sign.x && p.y === sign.y);
    expect(placed).toHaveLength(1);
  });
});

describe('the Paddock canvas: the gate', () => {
  it('stands at most two newcomers, one below the other, at the open side of the rails', () => {
    const art = artSize('paddock');
    expect(gateSpots(0)).toEqual([]);
    expect(gateSpots(1)).toHaveLength(1);
    const two = gateSpots(5);
    expect(two).toHaveLength(MAX_AT_GATE);
    expect(two[1]?.y).toBe((two[0]?.y ?? 0) + CREATURE_PX);
    expect(two[0]?.x).toBe(art.width - 2);
  });

  it('the gate’s tap covers every newcomer drawn', () => {
    const t = gateTarget();
    for (const n of gateSpots(MAX_AT_GATE)) {
      expect(n.x).toBeGreaterThanOrEqual(t.x);
      expect(n.x + CREATURE_PX).toBeLessThanOrEqual(t.x + t.w);
      expect(n.y).toBeGreaterThanOrEqual(t.y);
      expect(n.y + CREATURE_PX).toBeLessThanOrEqual(t.y + t.h);
    }
  });
});

describe('the Paddock canvas: who roams and where each one is', () => {
  const free = homeInput('busy', true).creatures.map((c) => ({ ...c, busy: null, away: false }));
  const [a, b, c] = free;
  if (a === undefined || b === undefined || c === undefined) throw new Error('fixture');
  const visit = sampleValley(free, []);

  it('every free creature roams except the Paddock’s helper, a student and one away', () => {
    expect(roamersOf(free, visit, null).map((x) => x.id)).toEqual(free.map((x) => x.id));
    expect(roamersOf(free, visit, a.id).map((x) => x.id)).not.toContain(a.id);
    expect(roamersOf(free, visit, null, new Set([b.id])).map((x) => x.id)).not.toContain(b.id);
    const away = free.map((x) => (x.id === c.id ? { ...x, away: true } : x));
    expect(roamersOf(away, visit, null).map((x) => x.id)).not.toContain(c.id);
  });

  it('a creature at a communal seat is helping, not roaming, and says where', () => {
    const helped = withCommons(visit, undefined, { place: 'paddock', creatureId: a.id });
    expect(roamersOf(free, helped, null).map((x) => x.id)).not.toContain(a.id);
    expect(whereLine(a, helped, new Set())).toBe('Helping build the Paddock');
    expect(whereLine(b, helped, new Set())).toBe('At home in the Paddock');
    expect(whereLine(b, helped, new Set([b.id]))).toBe('At the School');
    expect(whereLine({ ...b, away: true }, helped, new Set())).toBe('Away');
  });
});
