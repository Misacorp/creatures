/**
 * The 44 px tap target rule (`styles/base/utilities.css`, `tap-44`): a control drawn smaller keeps a 44 px hit box on a phone. This keeps
 * the stylesheet honest: the rule exists, is a centred invisible box of at least 44 px, and the plates and the glossary chips use it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(path, 'utf8');

describe('the 44 px tap target', () => {
  const css = read('src/styles/base/utilities.css');

  it('is one rule: a centred box of at least 2.75rem on a phone', () => {
    expect(css).toMatch(/@media \(max-width: 45rem\), \(pointer: coarse\)/);
    expect(css).toMatch(
      /\.tap-44::before,\s*\.gtag-chip::before \{[^}]*width: max\(100%, calc\(2\.75rem/s,
    );
    expect(css).toMatch(
      /\.tap-44::before,\s*\.gtag-chip::before \{[^}]*height: max\(100%, calc\(2\.75rem/s,
    );
  });

  it('is used by the scene plates and the now line', () => {
    const scene = read('src/raid-canvas/RaidScene.tsx');
    expect(scene).toContain('class="rc-plate tap-44"');
    expect(scene).toContain('class="rc-now-button tap-44"');
  });
});

describe('a silenced Knack stays struck through', () => {
  it('strikes each word, because the words are inline-blocks a text decoration does not reach', () => {
    const css = read('src/styles/components/fight-v2.css');
    expect(css).toMatch(
      /\.slot-knack\.silenced \.slot-knack-word \{\s*text-decoration: line-through;/,
    );
  });
});
