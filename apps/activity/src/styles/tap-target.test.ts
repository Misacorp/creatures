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
      /\.tap-44::before,\s*\.gtag-chip::before,[^{]*\{[^}]*width: max\(100%, calc\(2\.75rem/s,
    );
    expect(css).toMatch(
      /\.tap-44::before,\s*\.gtag-chip::before,[^{]*\{[^}]*height: max\(100%, calc\(2\.75rem/s,
    );
  });

  it('caps the tap box of a chip in a row that can wrap, so it never covers the chip above', () => {
    expect(css).toMatch(
      /\.idc-badge \.gtag-chip::before,\s*.find-row-tags \.gtag-chip::before,[^{]*\{[^}]*height: max\(100%, 2\.25rem\);/s,
    );
    expect(css).not.toContain('row-gap: 1.75rem');
  });

  it("also covers the controls CG10 found under 44 px: switch, pad-less buttons, the bag's bulk bar, the lounge corner", () => {
    for (const selector of [
      'button.switch',
      'button.ip-act',
      '.book-use',
      'button.bulk-clear',
      '.bulk-actions > button',
      // Found at 44 x 40 on a phone (360 x 640) by the combat check's walker: the drawing stays, only the hit box grows.
      'button.howto-close',
      'button.settings-howto',
      'button.sch-send',
      '.bag-tools-actions > button',
    ]) {
      expect(css, selector).toContain(`${selector}::before`);
    }
  });

  it("keeps the Scoreboard's fold head (the compact accordion head) 44 px tall on a phone", () => {
    const accordion = read('src/styles/components/accordion.css');
    expect(accordion).toMatch(
      /@media \(max-width: 45rem\), \(pointer: coarse\) \{\s*\.acc-head\.compact \{\s*min-height: 2\.75rem;/,
    );
  });

  it('makes a whole modifier line the target of its note, 32 px tall so the lines never cover each other', () => {
    expect(css).toMatch(
      /\.line > \.gtag::before \{[^}]*left: 0;[^}]*right: 0;[^}]*height: max\(100%, 2rem\);/s,
    );
    expect(css).toMatch(/\.line > \.gtag \{\s*position: static;/);
  });

  it("gives the bag's select box a box up to 40 px (never reaching the tile's middle), the tip's X and the flip arrows theirs, on a phone only", () => {
    const select = read('src/styles/components/select-grid.css');
    // The button is at most 40% of its tile and its phone box 8 px more, so the box ends before the middle of any tile over 40 px.
    expect(select).toMatch(
      /\.select-check \{[^}]*width: min\(2rem, 40%\);[^}]*height: min\(2rem, 40%\);/s,
    );
    expect(select).toMatch(
      /@media \(max-width: 45rem\), \(pointer: coarse\) \{\s*\.select-check::before \{[^}]*width: min\(2\.5rem, calc\(100% \+ 0\.5rem\)\);[^}]*height: min\(2\.5rem, calc\(100% \+ 0\.5rem\)\);/s,
    );
    const close = read('src/styles/components/close-button.css');
    expect(close).toMatch(/button\.close-inline::before \{[^}]*width: calc\(2\.75rem \+ 1px\)/s);
    const flip = read('src/styles/components/flip.css');
    expect(flip).toMatch(
      /button\.flip-btn\.flip-btn-compact \{[^}]*min-width: 2\.75rem;[^}]*min-height: 2\.75rem;/s,
    );
  });

  it('is used by the scene plates', () => {
    const scene = read('src/raid-canvas/RaidScene.tsx');
    expect(scene).toContain('class="rc-plate tap-32 tap-44"');
  });

  it('has a 32 px box on any pointer for a scene plate, that the phone 44 px comes after and wins', () => {
    const css = read('src/styles/base/utilities.css');
    expect(css).toMatch(
      /\.tap-32::before \{[^}]*width: max\(100%, calc\(2rem \+ 2px\)\);[^}]*height: max\(100%, calc\(2rem \+ 2px\)\);/s,
    );
    expect(css.indexOf('.tap-32::before')).toBeLessThan(css.indexOf('@media (max-width: 45rem)'));
  });

  it("gives the Cave arch's figures a 44 px box no wider than the 36 px they stand apart", () => {
    expect(read('src/cave-canvas/CaveScene.tsx')).toContain(
      'class="cave-creature vy-stand-btn tap-44"',
    );
    expect(read('src/styles/views/cave-canvas.css')).toMatch(
      /\.cave-place > \.cave-creature\.tap-44::before \{[^}]*min\(calc\(2\.75rem \+ 1px\), calc\(18px \* var\(--mouth-s\)\)\)/s,
    );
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

describe('the raid frame keeps its 44 px on hover and press', () => {
  it('no raid rule sets a smaller min-height or min-width on a move or the now line while hovered or pressed', () => {
    const raid = read('src/styles/views/raid-canvas.css').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, head = '', body = ''] of raid.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const hits = head
        .split(',')
        .some((part) => /(rc-move|rc-now-button)/.test(part) && /:(hover|active)/.test(part));
      if (!hits) continue;
      for (const [, name = '', value = ''] of body.matchAll(
        /(min-height|min-width)\s*:\s*([^;]+);/g,
      )) {
        // A rule that resets the size to nothing is the bug: the tile shrinks under the pointer. Only 2.75rem (44 px) or more is allowed.
        const rem = /^([\d.]+)rem$/.exec(value.trim());
        expect(rem !== null && Number(rem[1]) >= 2.75, `${head.trim()} { ${name}: ${value} }`).toBe(
          true,
        );
      }
    }
  });
});
