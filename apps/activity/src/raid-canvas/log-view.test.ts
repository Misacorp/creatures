/** The fight log in player words: names from the fight, "Row n, lane n" as the board says it, bookkeeping dropped, a Guard save kept. */
import type { FightEvent } from '@creatures/engine/v2';
import { describe, expect, it } from 'vitest';
import replay from '../fixtures/v2-replay.json';
import { logRounds, placeWords, roundHeading, type LogContext } from './log-view';

const fighter = (key: string, name: string, row: number, col: number, element = 'ember') => ({
  key,
  name,
  species: 'voltaro',
  element,
  row,
  col,
});

const ctx: LogContext = {
  fighters: [
    fighter('a', 'Thornbuck', 0, 0, 'grove'),
    fighter('b', 'Hearthshell', 0, 1),
    fighter('c', 'Kilnmole', 2, 1),
  ],
  boss: { id: 'tidal-colossus', name: 'Tidal Colossus', element: 'tide' },
  moves: { spray: 'Spray' },
  players: { m1: 'Misa' },
};

const ev = (round: number, board: FightEvent['board'], text = ''): FightEvent => ({
  round,
  turn: 0,
  kind: 'board',
  text,
  ...(board === undefined ? {} : { board }),
});

const hit = (from: string | null, to: string | null, extra: object = {}): FightEvent['board'] => ({
  type: 'hit',
  from,
  to,
  damage: 30,
  crit: false,
  blocked: false,
  dodged: false,
  ...extra,
});

const texts = (events: FightEvent[]): string[] =>
  logRounds(events, ctx).flatMap((r) => r.lines.map((l) => l.text));

describe('the board words', () => {
  it('says a place as the board does: row and lane, counted from 1', () => {
    expect(placeWords(0, 0)).toBe('Row 1, lane 1');
    expect(placeWords(2, 1)).toBe('Row 3, lane 2');
  });

  it('a move announces the creatures it lands on by name and place, never "slot"', () => {
    const [round] = logRounds(
      [
        ev(1, {
          type: 'announce',
          move: 'spray',
          slots: [
            [0, 1],
            [2, 1],
            [1, 1],
            [1, 2],
          ],
        }),
      ],
      ctx,
    );
    const line = round?.lines[0]?.text ?? '';
    expect(line).toBe(
      'Spray will land on Hearthshell (Row 1, lane 2), Kilnmole (Row 3, lane 2), Row 2, lane 2 and 1 more',
    );
    expect(line).not.toMatch(/slot/i);
    expect(round?.lines[0]?.actor).toEqual({ kind: 'boss', id: 'tidal-colossus' });
  });
});

describe('the lines', () => {
  it('groups by round with a heading, the first lines of a stage before round 1 under their own', () => {
    const rounds = logRounds(
      [
        ev(0, { type: 'resistance', element: 'ember' }),
        ev(1, hit('a', null)),
        ev(1, hit(null, 'b')),
        ev(2, hit('a', null)),
      ],
      ctx,
    );
    expect(rounds.map((r) => [r.heading, r.lines.length])).toEqual([
      ['Before the fight', 1],
      ['Round 1', 2],
      ['Round 2', 1],
    ]);
    expect(roundHeading(3)).toBe('Round 3');
  });

  it('a creature hit has its picture, its element and the number that landed', () => {
    const [round] = logRounds([ev(1, hit('a', null))], ctx);
    expect(round?.lines[0]).toMatchObject({
      text: 'Thornbuck hits Tidal Colossus',
      actor: { kind: 'creature', species: 'voltaro' },
      element: 'grove',
      amount: { value: 30, heal: false },
    });
  });

  it('a blocked or dodged hit is the target holding its ground, with no number', () => {
    const lines = logRounds(
      [
        ev(1, hit(null, 'a', { blocked: true, damage: 0 })),
        ev(1, hit('a', null, { dodged: true, damage: 0 })),
      ],
      ctx,
    )[0]?.lines;
    expect(lines?.map((l) => l.text)).toEqual([
      "Thornbuck blocks Tidal Colossus's hit",
      "Tidal Colossus dodges Thornbuck's hit",
    ]);
    expect(lines?.every((l) => l.amount === null)).toBe(true);
  });

  it('a Guard save is kept: who guarded whom and what it saved', () => {
    expect(
      texts([
        ev(1, { type: 'intercept', guard: 'c', who: 'b' }),
        ev(1, { type: 'cover', guard: 'c', who: 'b', prevented: 24 }),
        ev(1, hit(null, 'b', { by: 'c' })),
      ]),
    ).toEqual([
      'Kilnmole guards Hearthshell, saving 24',
      "Kilnmole takes Tidal Colossus's hit for Hearthshell",
    ]);
  });

  it('drops the engine bookkeeping (round starts, boss turns, intercepts, Stores, sure hits)', () => {
    expect(
      texts([
        ev(1, { type: 'round', round: 1 }),
        ev(1, { type: 'bossTurn', row: 0 }),
        ev(1, { type: 'intercept', guard: 'c', who: 'b' }),
        ev(1, { type: 'store', who: 'a', value: 2 }),
        ev(1, { type: 'sure', who: 'a', by: 'b' }),
        ev(1, { type: 'forgo', who: 'a' }),
        ev(1, { type: 'fizzle', state: 'off' }),
        { round: 1, turn: 0, kind: 'target', text: 'Thornbuck (row 1, slot 1) <- plain' },
      ]),
    ).toEqual([]);
  });

  it('marks and reactions use the content element names, not ids', () => {
    const lines = texts([
      ev(1, { type: 'mark', element: 'tide', stacks: 2, sealed: false }),
      ev(1, { type: 'reaction', by: 'b', mark: 'tide', spent: 1, bonus: 185, left: 0 }),
    ]);
    expect(lines[0]).toBe('Tidal Colossus now has Tide mark ×2');
    expect(lines[1]).toMatch(/^Hearthshell cashes Tide mark/);
    expect(lines.join(' ')).not.toMatch(/\btide\b|\bx[0-9]/);
  });
});

describe('a real stage', () => {
  it('turns the whole fixture fight into lines with no id and no engine wording', () => {
    const real = replay as unknown as {
      events: FightEvent[];
      fighters: LogContext['fighters'];
      boss: LogContext['boss'];
      moveNames: Record<string, string>;
    };
    const rounds = logRounds(real.events, {
      fighters: real.fighters,
      boss: real.boss,
      moves: real.moveNames,
      players: {},
    });
    expect(rounds.length).toBeGreaterThan(3);
    const all = rounds.flatMap((r) => r.lines.map((l) => l.text)).join('\n');
    expect(all).not.toMatch(/slot|\(row \d|<-|[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(all).toMatch(/hits/);
  });
});
