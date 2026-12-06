import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A phone's first panel step has no Back, only the title and the X (`CanvasPanel.closeOnly`; UX audit VL12). These panels are one
 * step each, so each says so.
 */
const ONE_STEP: Record<string, string[]> = {
  'FairgroundCanvas.tsx': [
    "'Prize Stall'",
    "'Rules'",
    "'The show'",
    "'Last show'",
    "'Medals'",
    "'Standings'",
    'stallEvent.name',
  ],
  'BonfireCanvas.tsx': ['creatureName(whole)', "'Resting by the fire'"],
  'PaddockCanvas.tsx': ["'The gate'", 'creatureName(one)'],
};

describe('valley panel heads', () => {
  for (const [file, titles] of Object.entries(ONE_STEP)) {
    for (const title of titles) {
      it(`${file}: ${title} is close-only`, () => {
        const src = readFileSync(`src/valley/${file}`, 'utf8');
        const at = src.indexOf(`title: ${title},`);
        expect(at).toBeGreaterThan(-1);
        expect(src.slice(at, at + 300)).toContain('closeOnly: true');
      });
    }
  }
});
