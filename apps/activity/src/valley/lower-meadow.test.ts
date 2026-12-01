import { describe, expect, it } from 'vitest';
import { CORNER } from './builders-corner';
import { lowerMeadow } from './lower-meadow';

describe('the meadow under a place', () => {
  it('fills a tall phone’s bare band with pieces that stay inside the scene, under the area', () => {
    const pieces = lowerMeadow({ W: 98, H: 211 }, { corner: null }, 100);
    expect(pieces.length).toBeGreaterThan(8);
    for (const p of pieces) {
      expect(p.y).toBeGreaterThanOrEqual(100);
      expect(p.y + p.sprite.rows.length).toBeLessThan(211);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(98);
    }
  });

  it('is nothing where the area already reaches the bottom', () => {
    expect(lowerMeadow({ W: 98, H: 100 }, { corner: null }, 95)).toEqual([]);
  });

  it('leaves the builders’ corner clear', () => {
    const corner = { x: 10, y: 150 };
    for (const p of lowerMeadow({ W: 98, H: 211 }, { corner }, 100)) {
      const w = p.sprite.rows[0]?.length ?? 0;
      const over =
        p.x + w > corner.x &&
        p.x < corner.x + CORNER.w &&
        p.y + p.sprite.rows.length > corner.y &&
        p.y < corner.y + CORNER.h;
      expect(over).toBe(false);
    }
  });

  it('is the same every time', () => {
    expect(lowerMeadow({ W: 120, H: 200 }, { corner: null }, 90)).toEqual(
      lowerMeadow({ W: 120, H: 200 }, { corner: null }, 90),
    );
  });
});
