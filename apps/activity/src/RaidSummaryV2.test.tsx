import { afterEach, describe, expect, it } from 'vitest';
import { RaidSummaryCardV2 } from './RaidSummaryV2';
import { createPage, find, visibleText, type FakeElement, type Page } from './test-dom';
import { statsSample } from './workbench/fight-v2-sample';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const rewards = {
  essence: 120,
  finaleLoot: null,
  festivalLoot: null,
  festivalGrant: null,
  rankChange: null,
  progress: null,
};

function draw(mode: 'reveal' | 'result'): string {
  const stats = statsSample({ slot: 1, players: 3, stage: 1, seed: 'once' });
  page = createPage();
  page.draw(<RaidSummaryCardV2 stats={stats} rewards={rewards} mode={mode} id="r" />);
  return visibleText(page.root);
}

describe("a stage's summary says how it went once", () => {
  it('opened from its row (result): the title is for assistive technology only and the outcome shows once', () => {
    const text = draw('result');
    expect(text).not.toContain('of the boss');
    // The title stays for assistive technology only.
    const title = find(
      page?.root as FakeElement,
      (e) => e.localName === 'h4' && (e.getAttribute('class') ?? '').includes('visually-hidden'),
    );
    expect(title).toHaveLength(1);
    expect(text.match(/Cleared|Not cleared/g)).toHaveLength(1);
    // What only the card has stays: the scoreboard.
    expect(text).toContain('Scoreboard');
  });

  it('standing alone (the finale reveal): the outcome shows once, with the line on how it went', () => {
    const text = draw('reveal');
    expect(text.match(/Cleared|Not cleared/g)).toHaveLength(1);
    expect(text).toMatch(/of the boss's HP came off this stage|fell in round/);
  });
});
