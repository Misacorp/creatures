/**
 * Which way the Cave's map is drawn (`map-layout.ts`) and when the tray folds (`tray-fold.ts`), proved on pure functions with the numbers
 * of the windows that matter: a 360 x 640 phone, a tall phone, the 800 x 480 pop-out and a desktop.
 */
import { describe, expect, it } from 'vitest';
import { MIN_NODE, stackLayout } from '../dungeon-map';
import { SAMPLE_MAP } from '../dungeon-map-sample';
import { undercroftState } from '../dungeon-undercroft-sample';
import type { DungeonMapView } from '../dungeon-types';
import {
  caveFits,
  chooseCaveLayout,
  layoutOptions,
  mapBoxIn,
  mouthBox,
  orientationOf,
  planCave,
  sizeOptions,
  type CaveLayout,
  type CavePlanInput,
} from './map-layout';
import { ROOM_SHARE, mapSize } from './map-size';
import { CAVE_TRAY_FOLD, HANDLE_H, TRAY_GIVE, TRAY_H, needsFold } from './tray-fold';

const deep = undercroftState('entrance');
const level = deep.undercroft?.maps[0] as DungeonMapView;

/** The room the Cave's scene leaves for the arch and the map: the window less the HUD (44), the scene's top (54), the tray before a run (96). */
const field = (width: number, height: number, tray = true) => ({
  width,
  height: height - 44 - 54 - (tray ? TRAY_H : 0),
});

const plan = (
  f: { width: number; height: number },
  over: Partial<CavePlanInput> = {},
): CavePlanInput => ({
  field: f,
  map: SAMPLE_MAP,
  undercroft: [],
  wide: false,
  mouth: true,
  ...over,
});

describe('chooseCaveLayout (the raid chooseLayout)', () => {
  it('takes the first layout that fits, in the order down, compact, across', () => {
    const pick = (fits: Set<CaveLayout>, canAcross: boolean): CaveLayout =>
      chooseCaveLayout(canAcross, false, (l) => fits.has(l));
    expect(pick(new Set(['down', 'compact', 'across']), true)).toBe('down');
    expect(pick(new Set(['compact', 'across']), true)).toBe('compact');
    expect(pick(new Set(['across']), true)).toBe('across');
    expect(pick(new Set(['across']), false)).toBe('compact');
  });

  it('gives the last layout it may when none fits: across in a short landscape window, compact on a phone, down on a desktop', () => {
    expect(chooseCaveLayout(true, false, () => false)).toBe('across');
    expect(chooseCaveLayout(false, false, () => false)).toBe('compact');
    expect(chooseCaveLayout(false, true, () => false)).toBe('down');
  });

  it('never tries across in a window that is not a short landscape one', () => {
    const tried: CaveLayout[] = [];
    chooseCaveLayout(false, false, (l) => {
      tried.push(l);
      return false;
    });
    expect(tried).toEqual(['down', 'compact']);
  });
});

describe('planCave for the windows that matter', () => {
  it('a tall phone (412 x 915) keeps the vertical map', () => {
    expect(planCave(plan(field(412, 915, false)))).toBe('down');
  });

  it('a desktop keeps the vertical map, with or without an Undercroft', () => {
    expect(planCave(plan(field(1440, 900, false), { wide: true }))).toBe('down');
    expect(
      planCave(plan(field(1440, 900, false), { wide: true, undercroft: [level], mouth: false })),
    ).toBe('down');
  });

  it('the 800 x 480 pop-out turns the map across, with the arch at its left', () => {
    expect(planCave(plan(field(800, 480)))).toBe('across');
    expect(planCave(plan(field(800, 480, false), { mouth: false }))).toBe('across');
  });

  it('a 360 x 640 phone keeps the vertical map, the compact one, and does not turn it across', () => {
    expect(planCave(plan(field(360, 640)))).toBe('compact');
  });

  it('an Undercroft in the pop-out runs on across (it is dragged sideways, not turned down)', () => {
    expect(planCave(plan(field(800, 480, false), { undercroft: [level], mouth: false }))).toBe(
      'across',
    );
  });
});

describe('the across map fits the pop-out with no dragging, every room at least 44 px', () => {
  const f = field(800, 480);
  const box = mapBoxIn('across', f, true);
  const laid = stackLayout(SAMPLE_MAP, [], layoutOptions('across', false));
  const size = mapSize(box, laid, false, sizeOptions('across'));

  it('is not dragged', () => {
    expect(caveFits('across', plan(f))).toBe(true);
    expect(size.tall).toBe(false);
  });

  it('is as wide as the room beside the arch and not taller than the room it has', () => {
    const scale = size.size / laid.width;
    expect(size.size).toBeLessThanOrEqual(box.width);
    expect(laid.height * scale).toBeLessThanOrEqual(box.height);
    expect(scale).toBeGreaterThanOrEqual(ROOM_SHARE);
  });

  it('keeps the smallest room at 44 px or more', () => {
    const scale = size.size / laid.width;
    expect(MIN_NODE * scale).toBeGreaterThanOrEqual(44);
  });

  it('puts the arch at the left of the box and the map in the rest', () => {
    expect(box.width).toBe(f.width - mouthBox('across').width - 8);
  });
});

describe('the compact map on a 360 x 640 phone', () => {
  it('is as tight as 44 px rooms allow: the rows are closer than the standard map and the arch is half size', () => {
    const standard = stackLayout(SAMPLE_MAP, [], layoutOptions('down', false));
    const compact = stackLayout(SAMPLE_MAP, [], layoutOptions('compact', false));
    expect(compact.height).toBeLessThan(standard.height);
    expect(mouthBox('compact').height).toBeLessThan(mouthBox('down').height);
    expect(MIN_NODE * ROOM_SHARE).toBeGreaterThanOrEqual(44);
  });

  it('still does not fit above the tray: it is dragged, drawn at the smallest size that reads', () => {
    const f = field(360, 640);
    const laid = stackLayout(SAMPLE_MAP, [], layoutOptions('compact', false));
    const sized = mapSize(mapBoxIn('compact', f, true), laid, false, sizeOptions('compact'));
    expect(sized.tall).toBe(true);
    expect(sized.size).toBe(Math.floor(laid.width * ROOM_SHARE));
  });
});

describe('orientation', () => {
  it('only the across layout runs left to right', () => {
    expect(orientationOf('across')).toBe('across');
    expect(orientationOf('down')).toBe('down');
    expect(orientationOf('compact')).toBe('down');
  });
});

describe('the tray fold taste switch', () => {
  const phone = plan(field(360, 640));

  it('is off by default (a: the tray as it is)', () => {
    expect(CAVE_TRAY_FOLD).toBe('a');
    expect(needsFold('a', phone)).toBe(false);
  });

  it('b folds the tray on a short portrait phone whose map does not fit', () => {
    expect(needsFold('b', phone)).toBe(true);
  });

  it('b leaves the tray alone where the map fits, in a landscape window and before the scene is measured', () => {
    expect(needsFold('b', plan(field(412, 915)))).toBe(false);
    expect(needsFold('b', plan(field(800, 480)))).toBe(false);
    expect(needsFold('b', plan({ width: 0, height: 0 }))).toBe(false);
  });

  it('what folding gives back is the open tray less its handle, and gives the map more room', () => {
    expect(TRAY_GIVE).toBe(TRAY_H - HANDLE_H);
    const give = { width: phone.field.width, height: phone.field.height + TRAY_GIVE };
    const before = mapBoxIn('compact', phone.field, true).height;
    expect(mapBoxIn('compact', give, true).height - before).toBe(TRAY_GIVE);
    // Still short: the 360 x 640 phone has no room for seven 44 px rows even then (the leftover is reported, not hidden).
    expect(caveFits('compact', plan(give))).toBe(false);
  });
});
