/** The finale's reveal: the boss and the reward are the moment; one gold action, the X to close, and no "not available" line. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FinaleReveal } from './FinaleReveal';
import { revealHeadline, revealLine } from './finale-reveal-view';
import type { StatsEither } from './fight-v2-api';
import {
  byClass,
  byName,
  byRole,
  createPage,
  visibleText,
  type FakeElement,
  type Page,
} from './test-dom';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
});

const boss = { id: 'tidal-colossus', name: 'Tidal Colossus', turnOrder: null, gimmicks: [] };

function draw(cleared: boolean, extra: { onReplay?: () => void; onDismiss?: () => void } = {}) {
  // The numbers cannot be had in a test: the reveal must still be whole.
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  // A player who asks for less motion gets the end state at once: the reward is there to read.
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  page = createPage();
  page.draw(
    <FinaleReveal
      reveal={{ cleared, essence: 120 }}
      busy={false}
      afterAction={{
        week: '2026-W47',
        party: 1,
        ...(extra.onReplay === undefined ? {} : { onReplay: extra.onReplay }),
      }}
      boss={{ ...boss, effectiveRank: null }}
      onDismiss={extra.onDismiss ?? (() => undefined)}
    />,
  );
  return page;
}

describe('the reveal', () => {
  it('names the boss, shows it and the reward, and never says the stats are missing', () => {
    const p = draw(true, { onReplay: () => undefined });
    const text = visibleText(p.root);
    expect(text).toContain('Tidal Colossus falls!');
    expect(text).toContain('120');
    expect(text).not.toMatch(/not available|Loading the fight stats/i);
    expect(byClass(p.root, 'fr-boss')).toHaveLength(1);
    // While the numbers wait (and when they fail) the line has no words.
    expect(byClass(p.root, 'fr-line').every((el) => el.textContent.trim() === '')).toBe(true);
  });

  it('a boss that held stands and says so', () => {
    const p = draw(false, { onReplay: () => undefined });
    expect(visibleText(p.root)).toContain('Tidal Colossus holds.');
    expect(byClass(p.root, 'fr-boss')[0]?.getAttribute('class')).not.toContain('beaten');
    expect(byClass(draw(true).root, 'fr-boss')[0]?.getAttribute('class')).toContain('beaten');
  });

  it('has one gold action and closes with the X, not a "Got it"', () => {
    const calls: string[] = [];
    const p = draw(true, {
      onReplay: () => calls.push('replay'),
      onDismiss: () => calls.push('dismiss'),
    });
    expect(byName(p.root, 'button', /got it/i)).toHaveLength(0);
    expect(byName(p.root, 'button', /^watch replay$/i)).toHaveLength(1);
    const x = byName(p.root, 'button', /^close$/i);
    expect(x).toHaveLength(1);
    p.click(x[0] as FakeElement);
    p.click(byName(p.root, 'button', /^watch replay$/i)[0] as FakeElement);
    expect(calls).toEqual(['dismiss', 'replay']);
  });

  it('without a replay there is no gold action, only the X', () => {
    const p = draw(true);
    expect(byName(p.root, 'button', /watch/i)).toHaveLength(0);
    expect(byName(p.root, 'button', /^close$/i)).toHaveLength(1);
  });
});

describe('the dialog', () => {
  it('is a modal dialog named by its heading', () => {
    const p = draw(true, { onReplay: () => undefined });
    const card = byRole(p.root, 'dialog')[0] as FakeElement;
    expect(card.getAttribute('aria-modal')).toBe('true');
    expect(card.getAttribute('aria-labelledby')).toBe('finale-reveal');
  });

  it('Escape pressed inside the card dismisses it; one pressed elsewhere (a drawer) never does', () => {
    const calls: string[] = [];
    const p = draw(true, { onReplay: () => undefined, onDismiss: () => calls.push('dismiss') });
    p.key(p.root, 'Escape');
    p.key(byName(p.root, 'button', /^watch replay$/i)[0] as FakeElement, 'Enter');
    expect(calls).toEqual([]);
    p.key(byRole(p.root, 'dialog')[0] as FakeElement, 'Escape');
    expect(calls).toEqual(['dismiss']);
  });
});

describe('the words from the numbers', () => {
  it('the headline is the boss falling or holding', () => {
    expect(revealHeadline('Tidal Colossus', true)).toBe('Tidal Colossus falls!');
    expect(revealHeadline('Tidal Colossus', false)).toBe('Tidal Colossus holds.');
    expect(revealHeadline(null, true)).toBe('The boss falls!');
  });

  it('there is no line without the numbers', () => {
    expect(revealLine(null)).toBeNull();
  });

  it('a v2 stage says how it ended and what you dealt', () => {
    const found = {
      rules: 2,
      stats: {
        kill: true,
        rounds: 6,
        boss: { id: 'x', name: 'Tidal Colossus', hpMax: 100, hpStart: 100, hpEnd: 0 },
        players: [
          { displayName: 'Anna', you: false, damage: 100, knockouts: 0 },
          { displayName: 'Me', you: true, damage: 12480, knockouts: 1 },
        ],
      },
    } as unknown as StatsEither;
    expect(revealLine(found)).toBe('Tidal Colossus fell in round 6. You dealt 12,480 damage.');
  });
});
