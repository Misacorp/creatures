import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLATE_MAX_CSS, plateGap, plateInset, plateWidth } from './place-plates';

const CANVAS_CSS = readFileSync(new URL('../styles/views/canvas.css', import.meta.url), 'utf8');

describe('the width of a plate', () => {
  it('is the same number in canvas.css (`.cv-plate .nameplate`) and in TypeScript', () => {
    const rule = /\.cv-plate \.nameplate\s*\{[^}]*max-width:\s*([\d.]+)rem/.exec(CANVAS_CSS);
    expect(rule, 'canvas.css has no `.cv-plate .nameplate { max-width: <n>rem }`').not.toBeNull();
    expect(Number(rule?.[1]) * 16).toBe(PLATE_MAX_CSS);
  });

  it('is reserved in full by the gap between creatures', () => {
    for (const s of [3, 4, 5, 8]) {
      expect(plateGap(s).x).toBeGreaterThanOrEqual(Math.ceil(PLATE_MAX_CSS / s));
      expect(plateInset(s)).toBeGreaterThanOrEqual(0);
    }
  });

  it('plateWidth: a text’s plate in scene pixels, cut at the plate’s greatest width', () => {
    expect(plateWidth('abcd', 4)).toBe(Math.ceil((4 * 7 + 10) / 4));
    expect(plateWidth('x'.repeat(100), 4)).toBe(PLATE_MAX_CSS / 4);
    expect(plateWidth('x'.repeat(100), 3)).toBe(Math.ceil(PLATE_MAX_CSS / 3));
  });
});

describe('a target’s hit pad', () => {
  it('never reaches below the art’s bottom edge, where the plate hangs (a neighbour in front must not cover it)', () => {
    const rule = /button\.cv-target::before\s*\{([^}]*)\}/.exec(CANVAS_CSS)?.[1] ?? '';
    expect(rule).toMatch(/bottom:\s*0/);
    expect(rule).not.toMatch(/\btop:/);
  });
});
