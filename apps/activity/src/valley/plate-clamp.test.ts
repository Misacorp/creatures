import { describe, expect, it } from 'vitest';
import { clampPlate, plateExtentOf } from './plate-clamp';

const box = { x: 0, y: 0, w: 100, h: 60 };

describe('clampPlate', () => {
  it('leaves a plate that is whole where it is', () => {
    expect(clampPlate({ mid: 50, top: 20, w: 30, h: 8 }, box)).toEqual({ dx: 0, hidden: false });
  });
  it('moves a plate inward just far enough, from either side', () => {
    expect(clampPlate({ mid: 5, top: 20, w: 30, h: 8 }, box)).toEqual({ dx: 11, hidden: false });
    expect(clampPlate({ mid: 98, top: 20, w: 30, h: 8 }, box)).toEqual({ dx: -14, hidden: false });
  });
  it('hides a plate that is wider than the box or below or above it', () => {
    expect(clampPlate({ mid: 50, top: 20, w: 99, h: 8 }, box).hidden).toBe(true);
    expect(clampPlate({ mid: 50, top: 58, w: 30, h: 8 }, box).hidden).toBe(true);
    expect(clampPlate({ mid: 50, top: -4, w: 30, h: 8 }, box).hidden).toBe(true);
  });
  it('places a target plate from its box, offset and scale', () => {
    const e = plateExtentOf({ x: 10, y: 4, w: 16, h: 16 }, 'Bench', 2, 17, 3);
    expect(e).toEqual({ mid: 21, top: 21, w: 23, h: 9 });
  });
});
