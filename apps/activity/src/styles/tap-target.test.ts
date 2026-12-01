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

  it('keeps the rows of a wrapping chip row a tap box apart, so a chip never covers the one above it', () => {
    expect(css).toMatch(/p\.idc-badge,\s*span\.find-row-tags \{[^}]*row-gap: 1\.75rem;/s);
  });

  it('is used by the scene plates', () => {
    const scene = read('src/raid-canvas/RaidScene.tsx');
    expect(scene).toContain('class="rc-plate tap-44"');
  });

  it('gives the now line and the boss moves their own 44 px boxes, which never overlap the plates', () => {
    const raid = read('src/styles/views/raid-canvas.css');
    // The now line is a 44 px button itself (the plates' boxes would otherwise lie over a `tap-44` box cut by the window's top).
    expect(read('src/raid-canvas/RaidScene.tsx')).toContain('class="rc-now-button"');
    expect(raid).toMatch(/\.rc-now-button:is\(:hover, :active\) \{[^}]*min-height: 2\.75rem;/s);
    // A move is a 44 px tile and the tiles touch (an overlapping box would answer for its neighbour).
    expect(raid).toMatch(
      /\.rc-move:is\(:hover, :active\) \{[^}]*min-width: 2\.75rem;[^}]*min-height: 2\.75rem;/s,
    );
    expect(raid).toMatch(/\.rc-moves \{[^}]*gap: 0;/s);
    // The plates start under the now line with room for their own boxes (15 px each way beyond the drawn plate).
    expect(raid).toMatch(/--rc-top-pad: 3\.375rem;/);
    // No ring on a move's focus (the gold arrow is the cue, `art-focus.css`).
    expect(raid).not.toMatch(/\.rc-move:is\(:hover, :focus-visible\)/);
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
