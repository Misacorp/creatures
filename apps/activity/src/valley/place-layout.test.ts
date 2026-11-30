import { describe, expect, it } from 'vitest';
import { bonfireLayout, bonfireScale } from './bonfire-canvas';
import { FIRE_BOX, GRAND_BOX, MORE_CSS } from './bonfire-cast';
import { CORNER } from './builders-corner';
import { FRONT_FEET, STALL_H, STALL_W, marketLayout, marketScale } from './market-canvas';
import { paddockLayout, paddockScale, underFront } from './paddock-canvas';
import {
  ART_Y,
  SCALE,
  largestScale,
  modeFor,
  placeLayout,
  placeScale,
  HORIZON_SHARE,
  type PlaceFit,
} from './place-layout';
import { PADDOCK_ROAM_AREA, CREATURE_PX } from './place-cast';
import { PLATE_ROW_PX } from './place-plates';
import { artSize } from './place-scene';
import {
  SEATS_FEET,
  STAGE_BOTTOM,
  YARD_LEFT,
  YARD_RIGHT,
  schoolArt,
  schoolLayout,
  schoolScale,
} from './school-canvas';
import { sceneGeometry } from './SceneFrame';
import { SKY_BELOW_ART_TOP } from './place-scene';
import type { PlaceLayout } from './place-layout';
import { STALL, visitorBox, visitorScale } from './visitor-canvas';

const SIZES: [number, number][] = [
  [390, 844],
  [412, 780],
  [1100, 800],
  [1920, 1080],
];

/**
 * A layout as today's place has it, except the art's height: the horizon is the shared one now (`HORIZON_SHARE`), so every place's art
 * moves up or down, and the corner beside it with it (it keeps its offset from the art's feet).
 */
function sameButHeight(now: PlaceLayout, old: Omit<PlaceLayout, 'horizon' | 'ring'>): void {
  expect(now.mode).toBe(old.mode);
  expect(now.box).toMatchObject({ x: old.box.x, width: old.box.width, height: old.box.height });
  expect(now.ring).toBeDefined();
  expect(now.extent).toEqual(old.extent);
  expect(now.corner?.x ?? null).toBe(old.corner?.x ?? null);
  if (old.mode === 'beside') {
    expect((now.corner?.y ?? 0) - now.box.y).toBe((old.corner?.y ?? 0) - old.box.y);
  }
  if (old.mode === 'below') expect(now.corner?.y).toBeGreaterThanOrEqual(old.corner?.y ?? 0);
}

const plateRow = (s: number): number => Math.ceil(PLATE_ROW_PX / s);

// Each place's working area, as the place will state it (wave 2 moves these into the canvases).
const bonfireFit = (grand: boolean, corner: boolean): PlaceFit => ({
  corner,
  area: grand
    ? {
        left: -26,
        right: 90,
        narrow: 68,
        frontFeet: 74,
        art: GRAND_BOX,
        under: (s) => Math.ceil((PLATE_ROW_PX + MORE_CSS) / s),
      }
    : {
        left: -4,
        right: 60,
        narrow: 64,
        frontFeet: 80,
        art: FIRE_BOX,
        under: (s) => Math.ceil((PLATE_ROW_PX + MORE_CSS) / s),
      },
});

const paddockFit = (corner: boolean): PlaceFit => {
  const art = artSize('paddock');
  const left = PADDOCK_ROAM_AREA.x;
  const right = Math.max(
    PADDOCK_ROAM_AREA.x + PADDOCK_ROAM_AREA.width + CREATURE_PX,
    art.width - 2 + CREATURE_PX,
  );
  return {
    corner,
    area: {
      left,
      right,
      narrow: right - left,
      frontFeet: PADDOCK_ROAM_AREA.y + PADDOCK_ROAM_AREA.height + CREATURE_PX,
      art,
      under: underFront,
    },
  };
};

/** The Market's corner stood 12 from the stall (an accident); the shared gap is 10, so today's numbers need the 12 said. */
const marketFit = (corner: boolean, gapBeside?: number): PlaceFit => ({
  corner,
  ...(gapBeside === undefined ? {} : { gapBeside }),
  area: {
    left: 0,
    right: STALL_W,
    narrow: STALL_W,
    frontFeet: FRONT_FEET,
    art: { width: STALL_W, height: STALL_H },
    under: plateRow,
  },
});

const schoolFit = (corner: boolean): PlaceFit => ({
  corner,
  area: {
    left: YARD_LEFT,
    right: YARD_RIGHT,
    narrow: YARD_RIGHT - YARD_LEFT,
    frontFeet: STAGE_BOTTOM,
    levelFeet: SEATS_FEET,
    art: schoolArt(),
    under: plateRow,
  },
});

/** The stall has no corner; its plates and a little grass hang under it. */
const visitorFit: PlaceFit = {
  corner: false,
  area: {
    left: 0,
    right: STALL.width,
    narrow: STALL.width,
    frontFeet: STALL.height,
    art: STALL,
    under: (s) => plateRow(s) + 1,
  },
};

describe('largestScale', () => {
  it('returns the largest scale that fits, and the range floor when none does', () => {
    expect(largestScale(1000, 1000, () => true)).toBe(SCALE.max);
    expect(largestScale(1000, 1000, () => false)).toBe(SCALE.min);
    expect(largestScale(1000, 1000, (s) => s <= 5)).toBe(5);
    expect(largestScale(1000, 1000, (s) => s <= 7, { min: 1, max: 5 })).toBe(5);
    expect(largestScale(1000, 1000, () => false, { min: 1, max: 5 })).toBe(1);
  });

  it('asks with the window in scene pixels at that scale', () => {
    const seen: [number, number, number][] = [];
    largestScale(390, 844, (s, w, h) => {
      seen.push([s, w, h]);
      return false;
    });
    expect(seen[0]).toEqual([8, 49, 106]);
    expect(seen.at(-1)).toEqual([4, 98, 211]);
  });

  it('is the 3 to 8 of every place', () => {
    expect(SCALE).toEqual({ min: 3, max: 8 });
  });
});

describe('placeScale and placeLayout give what each place gives today', () => {
  for (const [w, h] of SIZES) {
    for (const corner of [false, true]) {
      const at = `${String(w)}x${String(h)}${corner ? ' with the corner' : ''}`;
      const geo = (s: number) => sceneGeometry(w, h, s);

      it(`Bonfire, ${at}`, () => {
        for (const grand of [false, true]) {
          const fit = bonfireFit(grand, corner);
          const s = bonfireScale(w, h, grand, corner);
          expect(placeScale(w, h, fit)).toBe(s);
          const old = bonfireLayout(geo(s), grand, corner);
          sameButHeight(placeLayout(geo(s), fit), old);
          expect(modeFor(geo(s).W, fit)).toBe(old.mode);
        }
      });

      it(`Paddock, ${at} `, () => {
        const fit = paddockFit(corner);
        const s = paddockScale(w, h, corner);
        expect(placeScale(w, h, fit)).toBe(s);
        sameButHeight(placeLayout(geo(s), fit), paddockLayout(geo(s), corner));
      });

      it(`Market, ${at} (with today's gap of 12)`, () => {
        const fit = marketFit(corner, 12);
        const s = marketScale(w, h, corner);
        expect(placeScale(w, h, fit)).toBe(s);
        sameButHeight(placeLayout(geo(s), fit), marketLayout(geo(s), corner));
      });

      it(`School, ${at}`, () => {
        const fit = schoolFit(corner);
        const s = schoolScale(w, h, corner);
        expect(placeScale(w, h, fit)).toBe(s);
        sameButHeight(placeLayout(geo(s), fit), schoolLayout(geo(s), corner));
      });
    }

    it(`Visitor, ${String(w)}x${String(h)} (no corner)`, () => {
      const old = visitorScale(w, h);
      const s = placeScale(w, h, visitorFit);
      // The visible change: the stall uses the shared top (`ART_Y`) in place of its own 20 and 16 CSS px, so it never fits a smaller scale.
      expect(s).toBeGreaterThanOrEqual(old);
      const g = sceneGeometry(w, h, old);
      const lay = placeLayout(g, visitorFit);
      const oldBox = visitorBox(g);
      expect(lay.mode).toBe('none');
      expect(lay.corner).toBeNull();
      expect(lay.box).toMatchObject({ x: oldBox.x, width: STALL.width, height: STALL.height });
      // The stall stands from the shared horizon, as every place does.
      expect(lay.horizon).toBe(lay.box.y + SKY_BELOW_ART_TOP);
      expect(lay.extent).toEqual({ left: oldBox.x, right: oldBox.x + STALL.width });
    });
  }
});

describe('one horizon for every place', () => {
  const places = (corner: boolean): [string, PlaceFit][] => [
    ['Bonfire', bonfireFit(false, corner)],
    ['Bonfire (grand)', bonfireFit(true, corner)],
    ['Paddock', paddockFit(corner)],
    ['Market', marketFit(corner)],
    ['School', schoolFit(corner)],
    ['Visitor', visitorFit],
  ];

  it('is the same scene row in every place for the same window, where the art has the room', () => {
    for (const [w, h] of SIZES) {
      for (const corner of [false, true]) {
        const rows = places(corner).map(([name, fit]) => {
          // Every place at the one scale, so the same window gives the same scene rows.
          const g = sceneGeometry(w, h, 3);
          return [name, placeLayout(g, fit).horizon, g.H] as const;
        });
        const want = Math.round((rows[0]?.[2] ?? 0) * HORIZON_SHARE);
        for (const [name, row] of rows) {
          expect(row, `${name} at ${String(w)}x${String(h)}`).toBe(want);
        }
      }
    }
  });

  it('on a phone is within one scale step of the same CSS px in every place at its own scale', () => {
    for (const [w, h] of [
      [390, 844],
      [412, 780],
    ] as const) {
      const css = places(false).map(([, fit]) => {
        const s = placeScale(w, h, fit);
        return placeLayout(sceneGeometry(w, h, s), fit).horizon * s;
      });
      expect(Math.max(...css) - Math.min(...css)).toBeLessThanOrEqual(Math.round(0.3 * 8 * 3) + 8);
      // The old places stood at 205 to 350.
      for (const v of css) expect(v).toBeGreaterThan(h * 0.2);
    }
  });

  it('never floats the art above the top nor pushes the area off the bottom', () => {
    for (const [w, h] of SIZES) {
      for (const [, fit] of places(true)) {
        const s = placeScale(w, h, fit);
        const g = sceneGeometry(w, h, s);
        const lay = placeLayout(g, fit);
        expect(lay.box.y).toBeGreaterThanOrEqual(ART_Y);
        if (lay.corner !== null && lay.mode === 'below') {
          expect(lay.corner.y).toBeGreaterThanOrEqual(
            lay.box.y + fit.area.frontFeet + fit.area.under(s),
          );
        }
      }
    }
  });

  it('is overridden only by a place that says so', () => {
    const g = sceneGeometry(390, 844, 3);
    const base = placeLayout(g, marketFit(false));
    const low = placeLayout(g, { ...marketFit(false), horizon: 0.4 });
    expect(low.horizon).toBeGreaterThan(base.horizon);
  });
});

describe('the visible changes', () => {
  it("the Market's corner stands 10 scene pixels from the stall, not 12", () => {
    const g = sceneGeometry(1100, 800, 4);
    const twelve = placeLayout(g, marketFit(true, 12));
    const ten = placeLayout(g, marketFit(true));
    expect(twelve.mode).toBe('beside');
    expect(ten.mode).toBe('beside');
    expect((twelve.corner?.x ?? 0) - twelve.ring.right).toBe(12);
    expect((ten.corner?.x ?? 0) - ten.ring.right).toBe(10);
    // The pair is centred as before: the group is 2 narrower, so the stall moves 1 right.
    expect(ten.box.x - twelve.box.x).toBe(1);
  });

  it('the stall is beside the corner only from a window 2 scene pixels narrower than before', () => {
    const w12 = STALL_W + 12 + CORNER.w + 12;
    expect(modeFor(w12 - 1, marketFit(true, 12))).toBe('below');
    expect(modeFor(w12 - 2, marketFit(true))).toBe('beside');
  });
});

describe('the layout is sane', () => {
  it('has no corner and the whole height for a place with none', () => {
    const lay = placeLayout(sceneGeometry(390, 844, 3), bonfireFit(false, false));
    expect(lay.mode).toBe('none');
    expect(lay.corner).toBeNull();
    expect(lay.extent).toEqual(lay.ring);
  });

  it('keeps the working area inside the scene at its scale', () => {
    for (const [w, h] of SIZES) {
      for (const fit of [bonfireFit(false, true), marketFit(true), schoolFit(true)]) {
        const s = placeScale(w, h, fit);
        const g = sceneGeometry(w, h, s);
        const lay = placeLayout(g, fit);
        expect(lay.extent.left).toBeGreaterThanOrEqual(0);
        expect(lay.extent.right).toBeLessThanOrEqual(g.W);
        if (lay.corner !== null) expect(lay.corner.y + CORNER.h).toBeLessThanOrEqual(g.H + 1);
      }
    }
  });
});
