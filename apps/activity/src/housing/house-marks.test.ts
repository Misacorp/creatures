import { describe, expect, it } from 'vitest';
import { floorMark, markBox, markKindOf, visibleMarks, wallMark } from './house-marks';

describe('the mark of an empty furniture spot', () => {
  it('is a floor mark for a spot on the ground and a wall mark for one that hangs; a display has none', () => {
    for (const type of ['floor-large', 'floor-small', 'rug', 'yard-small', 'porch']) {
      expect(markKindOf(type), type).toBe('floor');
    }
    for (const type of ['window', 'wall-large', 'wall-small', 'ceiling']) {
      expect(markKindOf(type), type).toBe('wall');
    }
    expect(markKindOf('display')).toBeNull();
  });

  it('stretches the floor mark to the spot: left slice, as many middle tiles as fit, right slice (widths round up to 4)', () => {
    const rest = floorMark(20, 'night', false);
    expect(rest.rows).toHaveLength(8);
    expect(rest.rows[0]?.length).toBe(20);
    expect(floorMark(18, 'night', false).rows[0]?.length).toBe(20);
    expect(floorMark(64, 'day', true).rows[0]?.length).toBe(64);
    // The day and the hover looks are other pictures of the same pixels.
    expect(floorMark(20, 'day', false).palette).not.toEqual(rest.palette);
    expect(floorMark(20, 'night', true).palette).not.toEqual(rest.palette);
    expect(wallMark('night', false).rows).toHaveLength(16);
    // Every pixel of the stretched mark has a colour (the slices' palettes are joined).
    for (const m of [rest, floorMark(64, 'day', true)]) {
      for (const ch of m.rows.join('')) if (ch !== '.') expect(m.palette[ch], ch).toBeDefined();
    }
  });

  it('lays a floor mark on the spot’s floor line and a wall mark centred under the spot’s top', () => {
    expect(markBox({ x: 10, y: 20, w: 40, h: 30 }, 'floor')).toEqual({ x: 10, y: 42, w: 40, h: 8 });
    expect(markBox({ x: 10, y: 20, w: 40, h: 30 }, 'wall')).toEqual({ x: 20, y: 20, w: 20, h: 16 });
  });

  it('draws the smaller spot’s mark and leaves out the bigger one’s while they would meet', () => {
    const shown = visibleMarks([
      { id: 'rug', type: 'rug', x: 0, y: 40, w: 80, h: 12 },
      { id: 'chair', type: 'floor-small', x: 30, y: 30, w: 16, h: 22 },
      { id: 'lamp', type: 'ceiling', x: 100, y: 0, w: 16, h: 16 },
      { id: 'shelf', type: 'wall-small', x: 104, y: 4, w: 24, h: 10 },
    ]);
    expect(shown.has('chair')).toBe(true);
    expect(shown.has('rug')).toBe(false);
    // Two hanging marks that meet: the smaller wins.
    expect(shown.has('shelf')).toBe(true);
    expect(shown.has('lamp')).toBe(false);
  });
});
