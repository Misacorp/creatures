import { describe, expect, it } from 'vitest';
import { VALLEY_SHARED_MARKS_CONCEPTS } from '../sprites/concepts/valley-shared-marks';
import { shadowFor } from '../sprites/creature-shadow';
import { sharedMark, sharedMarkHover, sharedMarkSize } from '../sprites/shared-marks';
import { swapPalette } from '../sprites/sprite-data';
import { cornerGround, cornerGroundAt } from './builders-corner-art';
import { CORNER, cornerPlacements } from './builders-corner';
import {
  MARKER_ART,
  MARKER_FEET,
  spotMarker,
  spotMarkerAt,
  spotMarkerHover,
  spotMarkerSize,
} from './place-markers';

const art = VALLEY_SHARED_MARKS_CONCEPTS.sprites;

describe('the shared marks: spot markers', () => {
  it('maps seat, helper and buy to the art, drawn by day, with a day hover look', () => {
    expect(MARKER_ART).toEqual({ seat: 'spot-seat', helper: 'spot-creature', buy: 'spot-anvil' });
    for (const [name, piece] of Object.entries(MARKER_ART) as [
      keyof typeof MARKER_ART,
      keyof typeof art,
    ][]) {
      const concept = art[piece];
      const day = concept?.alts?.['day'];
      if (concept === undefined || day === undefined) throw new Error(`no art for ${piece}`);
      expect(spotMarker(name)).toEqual(swapPalette(concept.sprite, day));
      expect(spotMarkerHover(name)).toBe(concept.variants?.['hover-day']);
    }
  });

  it('has the sizes the art session gave', () => {
    expect(spotMarkerSize('helper')).toEqual({ w: 20, h: 20 });
    expect(spotMarkerSize('seat')).toEqual({ w: 20, h: 10 });
    expect(spotMarkerSize('buy')).toEqual({ w: 24, h: 20 });
  });

  it('puts the feet (or the anvil) on the ring centre, centred on x', () => {
    // A 16 x 16 creature box at (100, 50): its feet row is 65.
    const box = { x: 100, y: 50, w: 16, h: 16 };
    expect(spotMarkerAt('helper', box)).toEqual({ x: 98, y: 65 - 15 });
    expect(spotMarkerAt('seat', box)).toEqual({ x: 98, y: 65 - 4 });
    expect(spotMarkerAt('buy', { ...box, w: 24 })).toEqual({ x: 100, y: 65 - 16 });
    expect(MARKER_FEET).toEqual({ seat: 4, helper: 15, buy: 16 });
  });
});

describe('the shared marks: furniture slots', () => {
  it('exposes the slot-* names with their sizes, a day look and a day hover look', () => {
    const sizes = {
      'slot-floor-left': { w: 4, h: 8 },
      'slot-floor-mid': { w: 4, h: 8 },
      'slot-floor-right': { w: 4, h: 8 },
      'slot-floor-20': { w: 20, h: 8 },
      'slot-floor-64': { w: 64, h: 8 },
      'slot-wall': { w: 20, h: 16 },
    } as const;
    for (const [name, size] of Object.entries(sizes) as [
      keyof typeof sizes,
      { w: number; h: number },
    ][]) {
      const concept = art[name];
      const day = concept?.alts?.['day'];
      if (concept === undefined || day === undefined) throw new Error(`no art for ${name}`);
      expect(sharedMark(name)).toEqual(swapPalette(concept.sprite, day));
      expect(sharedMarkSize(name)).toEqual(size);
      expect(sharedMarkHover(name)).toBe(concept.variants?.['hover-day']);
    }
  });
});

describe('the shared marks: shadows', () => {
  it('uses the art by sprite width, centred under the bottom row', () => {
    expect(shadowFor(12).sprite).toBe(sharedMark('shadow-s'));
    expect(shadowFor(16).sprite).toBe(sharedMark('shadow-m'));
    expect(shadowFor(24).sprite).toBe(sharedMark('shadow-l'));
    expect([
      sharedMarkSize('shadow-s'),
      sharedMarkSize('shadow-m'),
      sharedMarkSize('shadow-l'),
    ]).toEqual([
      { w: 12, h: 3 },
      { w: 16, h: 4 },
      { w: 24, h: 5 },
    ]);
  });
});

describe('the shared marks: the corner’s ground', () => {
  it('is picked by the corner’s width: the largest patch no wider than the corner', () => {
    expect(cornerGround(CORNER.w).name).toBe('worksite-ground-m');
    expect(cornerGround(60).name).toBe('worksite-ground-s');
    expect(cornerGround(40).name).toBe('worksite-ground-s');
    expect(cornerGround(112).name).toBe('worksite-ground-l');
    expect(cornerGround(200).name).toBe('worksite-ground-l');
    expect(cornerGround(CORNER.w)).toMatchObject({ w: 80, h: 28 });
  });

  it('lies centred across the corner, inside its box, with the front row (the helper’s feet) on it', () => {
    const ground = cornerGround(CORNER.w);
    const at = cornerGroundAt(CORNER, ground);
    expect(at.x).toBe(0);
    expect(at.y).toBeGreaterThanOrEqual(0);
    expect(at.y + ground.h).toBeLessThanOrEqual(CORNER.h);
    expect(at.y + ground.h).toBeGreaterThan(CORNER.feet);
  });

  it('is the first placement of the corner, one organic patch and no tiled square', () => {
    const out = cornerPlacements(10, 20, { material: 'timber', size: 's' });
    const ground = cornerGround(CORNER.w);
    const at = cornerGroundAt(CORNER, ground);
    expect(out[0]).toEqual({ sprite: ground.sprite, x: 10 + at.x, y: 20 + at.y });
    expect(out.filter((p) => p.sprite === ground.sprite)).toHaveLength(1);
  });
});

describe('the shared marks: hover look', () => {
  it('differs from the resting look only in colour', () => {
    for (const name of ['spot-creature', 'spot-seat', 'spot-anvil'] as const) {
      expect(sharedMarkHover(name).rows).toEqual(sharedMark(name).rows);
      expect(sharedMarkHover(name).palette).not.toEqual(sharedMark(name).palette);
    }
  });
});

describe('the shared marks: the night look', () => {
  it('is the set’s own palette and its `hover` variant, and day stays the default', () => {
    for (const name of [
      'slot-floor-left',
      'slot-floor-mid',
      'slot-floor-right',
      'slot-wall',
    ] as const) {
      expect(sharedMark(name, 'night')).toBe(art[name]?.sprite);
      expect(sharedMarkHover(name, 'night')).toBe(art[name]?.variants?.['hover']);
      expect(sharedMark(name)).toBe(sharedMark(name, 'day'));
      expect(sharedMarkHover(name)).toBe(sharedMarkHover(name, 'day'));
      expect(sharedMark(name, 'night').rows).toEqual(sharedMark(name).rows);
    }
  });
});
