import { describe, expect, it } from 'vitest';
import { FURNACE_PLATE_X, PLATE_AT, PLATE_H_PX, backPlateAt } from './forge-canvas';
import {
  INTERIOR_SCALE_MAX,
  doorPlateAt,
  floorPlateX,
  interiorLayout,
  interiorScale,
  SHORT_H,
  isShortRoom,
  sealedPlateX,
} from './forge-interior';
import { PLATE_MAX_CSS } from './place-plates';
import { sceneGeometry } from './SceneFrame';

/**
 * The cue of every clickable thing is its name plate (`CanvasTarget`'s `plate`): at no window size may two plates, or a plate and an
 * anvil's speech bubble, run into each other (Misa, 2026-11-16: "Stormr" and "Mistnewt" ran together, "Bag", "Plans" and "Floor"
 * touched, the bubbles covered the "Furnace" and "Valley" plates). Plates are CSS px (the pixel font does not scale), their places
 * scale with the room, so this is checked on the real layout at the sizes a Discord Activity gets.
 */

/** The window sizes (CSS px, the scene's box: the window less the HUD and the strip under the scene). */
const SIZES: [number, number][] = [
  [390, 700],
  // The Discord popout (800 x 480 less the HUD and the strip under the scene): the short arrangement.
  [800, 297],
  [1100, 650],
  [1440, 760],
  [1920, 900],
  [2560, 900],
  [3200, 1200],
];

interface Rect {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The widest plate a name of `chars` letters makes (the pixel font is about 8 px a letter, 5 px of padding each side). */
const plateW = (chars: number): number => Math.min(120, chars * 8 + 10);
/** An anvil's speech bubble (`.vy-bubble`): about 40 x 30 CSS px, standing 10 px over the smith's top. */
/** The widest a name plate under a creature or prop is drawn (CSS px). */
const FEET_PLATE_MAX = PLATE_MAX_CSS;
const BUBBLE = { w: 40, h: 30, lift: 10 };

function plates(w: number, h: number, owned: number): Rect[] {
  const s = interiorScale(w, h);
  const g = sceneGeometry(w, h, s);
  const lay = interiorLayout(g, Math.min(4, owned + 1));
  const out: Rect[] = [];
  const plate = (name: string, cx: number, top: number, chars: number, css?: number): void => {
    const w = css ?? plateW(chars);
    out.push({ name, x: cx * s - w / 2, y: top * s, w, h: PLATE_H_PX });
  };

  plate(
    'Furnace',
    lay.furnace.x + lay.furnace.w / 2 + FURNACE_PLATE_X,
    lay.furnace.y + lay.furnace.h,
    7,
  );
  plate('Valley', lay.door.x + lay.door.w / 2, lay.door.y + doorPlateAt(), 6);
  plate('Plans', lay.plans.x + lay.plans.w / 2, lay.plans.y + lay.plans.h, 5);
  plate('Bag', lay.chest.x + lay.chest.w / 2, lay.chest.y + lay.chest.h, 3);
  plate('Floor', lay.crate.x + lay.crate.w / 2 + floorPlateX(g), lay.crate.y + lay.crate.h, 5);
  plate(
    'Sealed crate',
    lay.sealed.x + lay.sealed.w / 2 + sealedPlateX(lay, g),
    lay.sealed.y + lay.sealed.h,
    12,
  );
  for (const [i, cell] of lay.cells.entries()) {
    // The longest plate the scene draws: a plate is capped at `PLATE_MAX_CSS` (the name at 96 CSS px, plus its level and rim: 112 measured with "99 Sproutle Ancientshell"); names are never cut.
    plate(`Anvil ${String(i)}`, cell.x + cell.w / 2, cell.y + PLATE_AT, 15, FEET_PLATE_MAX);
    if (i < owned) {
      // A smith's bubble: over the smith's head, centred on its sprite (16 wide).
      const cx = (cell.smith.x + 8) * s;
      out.push({
        name: `Bubble ${String(i)}`,
        x: cx - BUBBLE.w / 2,
        y: cell.smith.y * s - BUBBLE.lift - BUBBLE.h,
        w: BUBBLE.w,
        h: BUBBLE.h,
      });
    }
  }
  for (const [i, spot] of lay.backSpots.entries()) {
    // Target: 14 x 16 at (x - 7, y - 14); its plate sits `backPlateAt` down from the target's top.
    plate(`Smith ${String(i)}`, spot.x, spot.y - 14 + backPlateAt(i, s), 15);
  }
  return out;
}

const apart = (a: Rect, b: Rect): boolean =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('the Forge: plates and bubbles never run into each other', () => {
  for (const [w, h] of SIZES) {
    for (const owned of [0, 2, 4]) {
      it(`at ${String(w)} x ${String(h)} with ${String(owned)} anvils`, () => {
        const rects = plates(w, h, owned);
        const clashes: string[] = [];
        for (let i = 0; i < rects.length; i += 1) {
          for (let j = i + 1; j < rects.length; j += 1) {
            const a = rects[i];
            const b = rects[j];
            if (a === undefined || b === undefined) continue;
            if (!apart(a, b)) clashes.push(`${a.name} / ${b.name}`);
          }
        }
        expect(clashes).toEqual([]);
      });
    }
  }
});

describe('the Forge: the two crates at 360 px wide', () => {
  it("keep the Floor's plate and the Sealed crate's plate apart", () => {
    const [w, h] = [360, 700];
    const s = interiorScale(w, h);
    const g = sceneGeometry(w, h, s);
    const lay = interiorLayout(g, 2);
    const mid = (box: { x: number; w: number }, dx: number) => (box.x + box.w / 2 + dx) * s;
    const floor = mid(lay.crate, floorPlateX(g));
    const sealed = mid(lay.sealed, sealedPlateX(lay, g));
    // "Floor" (50 CSS px) and "Sealed crate" (106) side by side.
    expect(sealed - floor).toBeGreaterThanOrEqual((50 + 106) / 2);
  });
});

describe('the Forge: the scale and the arrangement are decided together', () => {
  it('draws the short arrangement exactly where the normal room does not fit at that scale', () => {
    for (let h = 200; h <= 420; h += 1) {
      const s = interiorScale(800, h);
      const g = sceneGeometry(800, h, s);
      // Short only at 2 or more, and then the normal room would not have fitted (its working height is cut) but the short one does.
      if (isShortRoom(g)) expect(s * 170 > h + s - 1 && s * SHORT_H <= h).toBe(true);
      else expect(s === 1 || g.H >= 170).toBe(true);
    }
    expect(isShortRoom(sceneGeometry(800, 339, interiorScale(800, 339)))).toBe(false);
  });
});

describe('the Forge scale fills the window', () => {
  it('takes the largest whole scale at which the room fits, up to the cap', () => {
    expect(interiorScale(390, 700)).toBe(3);
    // Wide and tall: the room grows with the window (it was held at 4 however big the window was).
    expect(interiorScale(1920, 900)).toBe(5);
    expect(interiorScale(2560, 1080)).toBe(6);
    expect(interiorScale(3200, 1800)).toBe(INTERIOR_SCALE_MAX);
    // Wide and short: the height decides, so the working height is never cut.
    expect(interiorScale(2560, 400)).toBe(2);
    // The popout: too short for the normal room at 2, so the short arrangement is drawn at 2 instead of the room at 1.
    expect(interiorScale(800, 297)).toBe(2);
    expect(isShortRoom(sceneGeometry(800, 297, 2))).toBe(true);
    expect(isShortRoom(sceneGeometry(1440, 760, interiorScale(1440, 760)))).toBe(false);
    // Too narrow for it: the normal room at 1.
    expect(interiorScale(500, 297)).toBe(1);
  });
});
