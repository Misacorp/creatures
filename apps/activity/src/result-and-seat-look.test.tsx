/**
 * The raid seat's look (the element as a small icon, an outline only on your own seats) and the one result card for the raid stage, the
 * finale and the Cave.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { RaidScene } from './raid-canvas/RaidScene';
import { cueClasses } from './ui/slot-cue';
import { RaidSummaryCardV2 } from './RaidSummaryV2';
import { paidAnything, Rewards } from './RaidSummaryParts';
import { ResultCard } from './ui/ResultCard';
import { SlotButton, type SlotModel } from './ui/SlotButton';
import { byClass, createPage, find, visibleText, type FakeElement, type Page } from './test-dom';
import { statsSample } from './workbench/fight-v2-sample';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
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

describe('the element as a small icon', () => {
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

describe('one result card', () => {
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

  it('leaves out a part that has nothing', () => {
    page = createPage();
    page.draw(<ResultCard hero={{ name: 'Foe', fell: false }} outcome="Defeated" rewards={null} />);
    expect(byClass(page.root, 'result-rewards')).toHaveLength(0);
    expect(visibleText(page.root)).toContain('Defeated');
  });
});

describe('the reaction-partner rule is untouched by the seat look', () => {
  it('a partner seat keeps the reaction ring (its own variable, --cue) and the others keep the dim', () => {
    const partner = cueClasses({
      partner: { who: 'partner', marks: ['tide'], as: 'cashes' },
    });
    expect(partner).toContain('cue-react');
    expect(partner.some((c) => c.startsWith('cue-el-'))).toBe(true);
    expect(cueClasses({ dim: true })).toContain('partner-dim');
  });

  it('colours that ring with --cue and the seat look only changes --el and fills', () => {
    const ring = readFileSync('src/styles/components/slot-cue.css', 'utf8');
    expect(ring).toMatch(/\.party-slot\.cue-react \{[^}]*var\(--cue\)/s);
    const b = readFileSync('src/styles/views/raid-canvas.css', 'utf8');
    const rules = [...b.matchAll(/\.rc-scene\.raid-scene[^{]*\{[^}]*\}/g)].map((m) => m[0]);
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

describe('the raid scene', () => {
  it('is the one the seat look belongs to', () => {
    const scene = drawScene({});
    expect(scene.getAttribute('class')).toContain('raid-scene');
  });

  it('is not the Cave scene: the Cave keeps its own seats', () => {
    expect(readFileSync('src/cave-canvas/CaveScene.tsx', 'utf8')).not.toContain('raid-scene');
    expect(readFileSync('src/raid-canvas/RaidScene.tsx', 'utf8')).toContain('raid-scene');
  });
});
