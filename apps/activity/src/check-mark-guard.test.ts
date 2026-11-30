import { describe, expect, it } from 'vitest';

/**
 * A guard against a text check mark in a component (`ui/CheckMark`). The character is drawn by whatever font the device falls back
 * to, so it looked different (and sometimes missing) between phones; the game's pixel `check` glyph is the one mark. A component
 * (`.tsx`) may not contain the character; draw `<CheckMark />` instead. (Data files such as `raid-timeline.ts` are not scanned.)
 */

const sources = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const CHECK_CHARACTERS = /[✓✔✅]/u;

describe('the text check mark', () => {
  it('is drawn by no component', () => {
    const offenders = Object.entries(sources)
      .filter(([, text]) => CHECK_CHARACTERS.test(text))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });

  it('scans the components (the guard is not looking at nothing)', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
  });
});
