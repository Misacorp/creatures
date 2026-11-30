import { describe, expect, it } from 'vitest';
import {
  BOARD_PAD,
  MIN_TILE_H,
  MIN_TILE_W,
  TILE_GAP,
  fitTileWidth,
  fitTiles,
  isTight,
  lanesThatFit,
} from './fit';

/** A phone's room for the strip: a 360 px window, the scene's 8 px each side. */
const PHONE = 344;
/** The seat as the CSS gives it before any fitting: 3.25 x 6.75 rem. */
const TILE = { tileW: 52, tileH: 108 };

describe('lanesThatFit', () => {
  it('counts the 44 px seats that fit across, with their gaps and the ring room', () => {
    // 7 lanes: 7 * 44 + 6 * 4 + 12 = 344.
    expect(lanesThatFit(PHONE)).toBe(7);
    expect(lanesThatFit(PHONE - 1)).toBe(6);
  });

  it('is never less than one', () => {
    expect(lanesThatFit(10)).toBe(1);
  });
});

describe('fitTileWidth', () => {
  it('keeps the seat as it is while the lanes fit', () => {
    expect(fitTileWidth(PHONE, 5, 52)).toBe(52);
  });

  it('narrows the seats so more lanes fit, never below the touch target', () => {
    const w = fitTileWidth(330, 6, 52);
    expect(w).toBe(49);
    expect(w).toBeGreaterThanOrEqual(MIN_TILE_W);
    expect(6 * w + 5 * TILE_GAP + BOARD_PAD).toBeLessThanOrEqual(330);
    expect(fitTileWidth(PHONE, 7, 52)).toBe(MIN_TILE_W);
    expect(fitTileWidth(PHONE, 15, 52)).toBe(MIN_TILE_W);
  });

  it('never makes a seat wider than it is', () => {
    expect(fitTileWidth(2000, 3, 52)).toBe(52);
  });
});

describe('fitTiles', () => {
  const base = { ...TILE, rows: 3, lanes: 5, width: PHONE };

  it('changes nothing when the scene fits', () => {
    expect(fitTiles({ ...base, excess: 0 })).toEqual({ ...TILE, pans: false, short: 0 });
    expect(fitTiles({ ...base, excess: -30 }).tileH).toBe(108);
  });

  it('takes the missing height off every row', () => {
    const fit = fitTiles({ ...base, excess: 60 });
    expect(fit.tileH).toBe(88);
    expect(fit.short).toBe(0);
  });

  it('stops at the shortest seat and says what the boss must give', () => {
    const fit = fitTiles({ ...base, excess: 200 });
    expect(fit.tileH).toBe(MIN_TILE_H);
    // 200 px missing, 3 rows gave 3 * (108 - 74) = 102.
    expect(fit.short).toBe(98);
  });

  it('four rows give more than three', () => {
    expect(fitTiles({ ...base, rows: 4, excess: 200 }).short).toBe(64);
  });

  it('pans only when more lanes than fit at 44 px', () => {
    expect(fitTiles({ ...base, lanes: 7, excess: 0 }).pans).toBe(false);
    expect(fitTiles({ ...base, lanes: 8, excess: 0 }).pans).toBe(true);
    // The most a party holds: 15 players, a lane each.
    expect(fitTiles({ ...base, lanes: 15, excess: 0 })).toMatchObject({ tileW: 44, pans: true });
  });

  it('fits the lanes a phone is likely to show (up to 5) without panning, at full width', () => {
    for (const lanes of [1, 2, 3, 4, 5]) {
      const fit = fitTiles({ ...base, lanes, excess: 0 });
      expect(fit.pans).toBe(false);
      expect(fit.tileW).toBe(52);
    }
  });

  it('is tight when even the shortest seats and the smallest boss do not fit: the scene then scrolls, no row is clipped', () => {
    // 4 rows at 74 px give 4 * 34 = 136 px; 300 px missing, the boss gave its 48 px: 116 px still short.
    const tight = fitTiles({ ...base, rows: 4, excess: 300 - 48 });
    expect(tight.tileH).toBe(MIN_TILE_H);
    expect(isTight(tight)).toBe(true);
    expect(isTight(fitTiles({ ...base, rows: 4, excess: 100 }))).toBe(false);
  });
});
