/**
 * The three taste variations of the combat round (RC04 `FIGHT_SCALE`, RC13 `SEAT_CUES`, RC08 `RESULT_LAYOUT`): each ships with the default
 * A (today's look) and its other values are reachable by configuration, which these tests use. Misa picks; the loser is deleted in one edit.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultConfig } from './raid-canvas/config';
import { FIGHT_SCALE, GROW_MAX, grownBossScale, growStep, seatGrow } from './raid-canvas/fit';
import { RaidScene } from './raid-canvas/RaidScene';
import { cueClasses } from './ui/slot-cue';
import { RaidSummaryCardV2 } from './RaidSummaryV2';
import { paidAnything, Rewards } from './RaidSummaryParts';
import { RESULT_LAYOUT, ResultCard } from './ui/ResultCard';
import { SEAT_CUES } from './ui/slot-cue';
import { SlotButton, type SlotModel } from './ui/SlotButton';
import { byClass, createPage, find, visibleText, type FakeElement, type Page } from './test-dom';
import { statsSample } from './workbench/fight-v2-sample';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

describe('the defaults are today', () => {
  it('every switch is A', () => {
    expect(FIGHT_SCALE).toBe('A');
    expect(SEAT_CUES).toBe('A');
    expect(RESULT_LAYOUT).toBe('A');
    expect(defaultConfig(false)).toMatchObject({ fightScale: 'A', seatCues: 'A' });
  });
});

describe('RC04: the fight grows in whole steps while the room lasts', () => {
  it('grows one step at a time while the fight fits, up to the most', () => {
    let now = { grow: 0, ceiling: GROW_MAX };
    for (let step = 1; step <= GROW_MAX; step++) {
      now = growStep(now, true);
      expect(now.grow).toBe(step);
    }
    expect(growStep(now, true)).toEqual(now);
  });

  it('goes back one step when it does not fit, and does not try that step again', () => {
    const back = growStep({ grow: 3, ceiling: GROW_MAX }, false);
    expect(back).toEqual({ grow: 2, ceiling: 2 });
    expect(growStep(back, true)).toEqual(back);
  });

  it('never goes below the size it has', () => {
    expect(growStep({ grow: 0, ceiling: GROW_MAX }, false).grow).toBe(0);
  });

  it('draws the boss one whole scale bigger for each step, and the seats one for every two', () => {
    expect(grownBossScale(3, 0)).toBe(3);
    expect(grownBossScale(3, 2)).toBe(5);
    expect([0, 1, 2, 3, 8].map(seatGrow)).toEqual([0, 0, 1, 1, 4]);
    // The boss stays clearly larger than a seat at every step: 24 px a scale against 16.
    for (let g = 0; g <= GROW_MAX; g++) {
      expect(grownBossScale(3, g) * 24).toBeGreaterThan((3 + seatGrow(g)) * 16 * 1.3);
    }
  });
});

const slot = (mine: boolean): SlotModel => ({
  index: 0,
  ariaLabel: 'Seat 1',
  occupant: {
    species: 'mossback',
    name: 'Mossback',
    level: 20,
    ownId: mine ? 'c1' : null,
    mine,
    element: 'grove',
    v2: { role: 'support', knack: null, carried: null },
  },
});

function drawSeat(elementIcon: boolean | undefined): void {
  page = createPage();
  page.draw(
    <SlotButton
      slot={slot(true)}
      scale={3}
      emptyLabel="Add"
      disabled={false}
      status={null}
      over={false}
      shaking={false}
      dragging={null}
      cue={undefined}
      onHover={undefined}
      elementIcon={elementIcon}
      onPointerDown={() => undefined}
      onTap={() => undefined}
    />,
  );
}

describe('RC13: the element as a small icon (B)', () => {
  it('a seat draws no element icon by default', () => {
    drawSeat(undefined);
    expect(byClass(page?.root as never, 'slot-element')).toHaveLength(0);
  });

  it('a seat draws the element icon when asked', () => {
    drawSeat(true);
    expect(byClass(page?.root as never, 'slot-element')).toHaveLength(1);
  });
});

const rewards = {
  essence: 0,
  finaleLoot: null,
  festivalLoot: null,
  festivalGrant: null,
  rankChange: null,
  progress: null,
};

describe('RC08: one result layout (B)', () => {
  it('a stage that paid nothing has no reward tiles, and no zero', () => {
    expect(paidAnything(rewards)).toBe(false);
    expect(paidAnything({ ...rewards, essence: 17 })).toBe(true);
    page = createPage();
    page.draw(<Rewards rewards={rewards} big noZero />);
    expect(visibleText(page.root)).not.toMatch(/\b0\b/);
  });

  it('draws the boss, the outcome once, the rewards, then one fold for the scoreboard', () => {
    const stats = statsSample({ slot: 1, players: 3, stage: 1, seed: 'once' });
    page = createPage();
    page.draw(
      <RaidSummaryCardV2
        stats={stats}
        rewards={{ ...rewards, essence: 120 }}
        mode="result"
        id="r"
        layout="B"
      />,
    );
    const text = visibleText(page.root);
    expect(byClass(page.root, 'result-card')).toHaveLength(1);
    expect(text.match(/Cleared|Not cleared/g)).toHaveLength(1);
    expect(text).toContain(stats.boss.name);
    expect(text).toContain('Scoreboard');
    // No "Your rewards" heading, no second frame for the scoreboard: the fold is the only one.
    expect(text).not.toContain('Your rewards');
    expect(byClass(page.root, 'big').length).toBeGreaterThan(0);
  });

  it('keeps today’s card with A', () => {
    const stats = statsSample({ slot: 1, players: 3, stage: 1, seed: 'once' });
    page = createPage();
    page.draw(
      <RaidSummaryCardV2
        stats={stats}
        rewards={{ ...rewards, essence: 120 }}
        mode="result"
        id="r"
        layout="A"
      />,
    );
    expect(byClass(page.root, 'result-card')).toHaveLength(0);
    expect(visibleText(page.root)).toContain('Your rewards');
  });

  it('leaves out a part that has nothing', () => {
    page = createPage();
    page.draw(<ResultCard hero={{ name: 'Foe', fell: false }} outcome="Defeated" rewards={null} />);
    expect(byClass(page.root, 'result-rewards')).toHaveLength(0);
    expect(visibleText(page.root)).toContain('Defeated');
  });
});

describe('RC13: the reaction-partner rule is untouched by B', () => {
  it('a partner seat keeps the reaction ring (its own variable, --cue) and the others keep the dim', () => {
    const partner = cueClasses({
      partner: { who: 'partner', marks: ['tide'], as: 'cashes' },
    });
    expect(partner).toContain('cue-react');
    expect(partner.some((c) => c.startsWith('cue-el-'))).toBe(true);
    expect(cueClasses({ dim: true })).toContain('partner-dim');
  });

  it('the stylesheet colours that ring with --cue and B only changes --el and fills', () => {
    const ring = readFileSync('src/styles/components/slot-cue.css', 'utf8');
    expect(ring).toMatch(/\.party-slot\.cue-react \{[^}]*var\(--cue\)/s);
    const b = readFileSync('src/styles/views/raid-canvas.css', 'utf8');
    const rules = [...b.matchAll(/\.rc-scene\[data-cues='B'\][^{]*\{[^}]*\}/g)].map((m) => m[0]);
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(rule).not.toMatch(/cue-react|partner-dim|--cue|opacity/);
    }
  });
});

const sceneProps = {
  state: 'placing',
  plates: [],
  boss: { id: 'tidal-colossus', name: 'Tidal Colossus', element: 'tide', armour: 25 },
  hp: null,
  fallen: false,
  onBoss: () => undefined,
  moves: null,
  litMove: null,
  onMove: () => undefined,
  board: null,
};

function drawScene(extra: Partial<Parameters<typeof RaidScene>[0]>): FakeElement {
  page = createPage();
  page.draw(<RaidScene {...sceneProps} {...extra} />);
  return find(page.root, (e) =>
    (e.getAttribute('class') ?? '').includes('rc-scene'),
  )[0] as FakeElement;
}

describe('the raid scene carries its taste switches as attributes', () => {
  it('sets neither in A', () => {
    const scene = drawScene({ fightScale: 'A', seatCues: 'A' });
    expect(scene.getAttribute('data-fill')).toBeNull();
    expect(scene.getAttribute('data-cues')).toBeNull();
  });

  it('sets them in B', () => {
    const scene = drawScene({ fightScale: 'B', seatCues: 'B' });
    expect(scene.getAttribute('data-fill')).toBe('B');
    expect(scene.getAttribute('data-cues')).toBe('B');
  });

  it('sets the floor for C: the fill attribute and the floor variables', () => {
    const scene = drawScene({ fightScale: 'C' });
    expect(scene.getAttribute('data-fill')).toBe('C');
    // The Cave's floor tile is a variable on the scene; where no canvas can draw (a test DOM) the set still names its scale.
    expect(scene.style.getPropertyValue('--cave-s')).toBe('2');
  });
});
