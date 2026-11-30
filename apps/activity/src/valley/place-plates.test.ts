import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { plateWidth as fairgroundPlateWidth } from './fairground-canvas';
import {
  PLATE_MAX_CSS,
  PLATE_MAX_PX,
  PLATE_RESERVE_CSS,
  plateGap,
  plateInset,
  plateWidth,
} from './place-plates';

const CANVAS_CSS = readFileSync(new URL('../styles/views/canvas.css', import.meta.url), 'utf8');

describe('the width of a plate', () => {
  it('is the same number in canvas.css (`.cv-plate .nameplate`) and in TypeScript', () => {
    const rule = /\.cv-plate \.nameplate\s*\{[^}]*max-width:\s*([\d.]+)rem/.exec(CANVAS_CSS);
    expect(rule, 'canvas.css has no `.cv-plate .nameplate { max-width: <n>rem }`').not.toBeNull();
    expect(Number(rule?.[1]) * 16).toBe(PLATE_MAX_CSS);
  });

  it('is reserved by `PLATE_RESERVE_CSS`, never more than the plate is wide (the switch to the full width is the lead’s)', () => {
    expect(PLATE_RESERVE_CSS).toBeLessThanOrEqual(PLATE_MAX_CSS);
    expect(PLATE_MAX_PX).toBe(PLATE_RESERVE_CSS);
    for (const s of [3, 4, 5, 8]) {
      expect(plateGap(s).x).toBeGreaterThanOrEqual(Math.ceil(PLATE_RESERVE_CSS / s));
      expect(plateInset(s)).toBeGreaterThanOrEqual(0);
    }
  });

  it('plateWidth: a text’s plate in scene pixels, cut at the plate’s greatest width', () => {
    expect(plateWidth('abcd', 4)).toBe(Math.ceil((4 * 7 + 10) / 4));
    expect(plateWidth('x'.repeat(100), 4)).toBe(PLATE_MAX_CSS / 4);
    expect(plateWidth('x'.repeat(100), 3)).toBe(Math.ceil(PLATE_MAX_CSS / 3));
    expect(fairgroundPlateWidth).toBe(plateWidth);
  });
});
