/** The Log drawer's body drawn: a heading per round, a row per line with its picture, words, element and number. */
import { afterEach, describe, expect, it } from 'vitest';
import type { FightEvent } from '@creatures/engine/v2';
import { byClass, createPage, visibleText, type Page } from '../test-dom';
import { LogList } from './LogList';
import type { FightLog } from './log-feed';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const events: FightEvent[] = [
  { round: 1, turn: 0, kind: 'board', text: '', board: { type: 'round', round: 1 } },
  {
    round: 1,
    turn: 0,
    kind: 'hit',
    text: 'Thornbuck (row 1, slot 1) <- plain',
    board: {
      type: 'hit',
      from: 'a',
      to: null,
      damage: 42,
      crit: false,
      blocked: false,
      dodged: false,
    },
  },
  {
    round: 2,
    turn: 0,
    kind: 'hit',
    text: 'x',
    board: {
      type: 'hit',
      from: null,
      to: 'a',
      damage: 0,
      crit: false,
      blocked: true,
      dodged: false,
    },
  },
];

const log: FightLog = {
  events,
  raw: ['Thornbuck (row 1, slot 1) <- plain'],
  context: {
    fighters: [
      { key: 'a', name: 'Thornbuck', species: 'voltaro', element: 'grove', row: 0, col: 0 },
    ],
    boss: { id: 'tidal-colossus', name: 'Tidal Colossus', element: 'tide' },
    moves: {},
    players: {},
  },
};

describe('the Log drawer body', () => {
  it('has a heading per round and a row per line, in words', () => {
    page = createPage();
    page.draw(<LogList log={log} />);
    const text = visibleText(page.root);
    expect(text).toContain('Round 1');
    expect(text).toContain('Round 2');
    expect(text).toContain('Thornbuck hits Tidal Colossus');
    expect(text).toContain('42');
    expect(text).toContain("Thornbuck blocks Tidal Colossus's hit");
    expect(byClass(page.root, 'log-round')).toHaveLength(2);
    // Each line carries the actor's picture and the element's icon.
    expect(byClass(page.root, 'log-art').length).toBe(2);
  });

  it("keeps the engine's own words out of the player's view", () => {
    page = createPage();
    page.draw(<LogList log={log} />);
    expect(visibleText(page.root)).not.toMatch(/<-|slot/);
  });
});
