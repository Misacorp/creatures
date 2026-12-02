/**
 * The raid's and the Cave's scene layout rules that only the stylesheet can hold (the browser check is the UX walker, `scripts/ux-walk.mjs`):
 * the wide layout is centred as a pair, the Cave holds still under a drawer (the canvas's pan rule, no padding of its own), and the Cave's
 * rock, walls and props.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (rel: string): string => readFileSync(`src/styles/${rel}`, 'utf8');
/** Every body of a rule whose selector ends in `selector`, joined (a selector may be given more than once). */
const rule = (source: string, selector: string): string => {
  const bodies: string[] = [];
  for (const [, head = '', body = ''] of source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (
      head
        .trim()
        .split(',')
        .some((part) => part.trim() === selector)
    )
      bodies.push(body);
  }
  expect(bodies.length, selector).toBeGreaterThan(0);
  return bodies.join('\n');
};

describe('the raid scene in a wide window', () => {
  const raid = css('views/raid-canvas.css');

  it('centres the boss column and the board as one pair, for the placing board and the stage alike', () => {
    for (const selector of [
      ".rc-scene[data-layout='wide']",
      ".rc-scene[data-layout='wide'] .stage-canvas",
    ]) {
      const body = rule(raid, selector);
      expect(body, selector).toMatch(/grid-template-columns: 14rem minmax\(0, max-content\);/);
      expect(body, selector).toMatch(/justify-content: center;/);
    }
  });

  it('hides the Knack line by the fit class, not by a clip', () => {
    expect(rule(raid, ".rc-scene[data-knack='off'] .slot-knack:not(.silenced)")).toMatch(
      /display: none;/,
    );
  });
});

describe('the Cave holds still under a drawer', () => {
  const cave = css('views/cave-canvas.css');

  it('has no re-centring in the clear space: the canvas and the Cave name no clear variables any more', () => {
    for (const file of ['views/canvas.css', 'views/cave-canvas.css', 'views/raid-canvas.css']) {
      expect(css(file), file).not.toContain('--pc-clear');
    }
  });

  it('pads the scene by nothing but the frame (the scene pans with the canvas, `panFor`)', () => {
    expect(cave).not.toMatch(/\.cave-scroll \{[^}]*padding-(left|right)/s);
    expect(cave).not.toMatch(/\.cave-scene > \.rc-top \{[^}]*padding-(left|right): var/s);
  });

  it('draws the walls at the edges of the cave room, which is as wide as the map needs', () => {
    expect(cave).toMatch(/--cave-room-w: min\(100%, calc\(var\(--cave-map-w/);
    expect(rule(cave, '.cave-wall-top')).toMatch(/left: var\(--cave-room-gap\);/);
    expect(rule(cave, '.cave-scene > .cave-wall-left')).toMatch(/left: var\(--cave-room-gap\);/);
    expect(rule(cave, '.cave-scene > .cave-wall-right')).toMatch(/right: var\(--cave-room-gap\);/);
    expect(rule(cave, '.cave-sheet')).toMatch(/width: var\(--cave-room-w, 100%\);/);
  });

  it('has no second fire beside the camp: the room icon is the fire', () => {
    expect(cave).not.toContain('cave-prop-fire');
    expect(readFileSync('src/cave-canvas/CaveScene.tsx', 'utf8')).not.toContain(
      "caveSprite('campfire-prop')",
    );
  });

  it('lays the top wall along the scene: the art, tiled sideways, at the art scale', () => {
    const scene = readFileSync('src/cave-canvas/CaveScene.tsx', 'utf8');
    expect(scene.split('cave-wall cave-wall-top').length - 1).toBe(2);
    expect(rule(cave, '.cave-wall-top')).toMatch(/background-image: var\(--cave-wall-top, none\);/);
    expect(rule(cave, '.cave-wall-top')).toMatch(
      /background-size: calc\(64px \* var\(--cave-s, 1\)\)/,
    );
  });
});
