/**
 * The fight log in player words: the engine's typed events (`FightEvent.board`) turned into lines grouped by round. Each line says who
 * acted (a creature or the boss, for its picture), the element the line is about (for its icon), what happened in words, and the number
 * that landed. Names come from the fight's own creatures, the boss and its card, and the content's element names, never ids. A place on
 * the board is said as the board says it: "Row 1, lane 2". Events that are only the engine's bookkeeping (a boss turn starting, a Store
 * changing, the Guard's intercept that the hit after it already says) leave no line.
 *
 * Pure: `logRounds` takes the events and what names them. The raw engine text stays available beside it, for the DEV build.
 */
import type { BoardEvent, FightEvent } from '@creatures/engine/v2';
import { ACTION_NAMES } from '../StageV2';
import { reactionName } from '../fight-v2';
import { elementName } from '../game';
import { rowNameV2 } from '../raid-board-v2';

/** What names the events: the fight's creatures (by key), the boss, its moves and the players. */
export interface LogContext {
  fighters: readonly {
    key: string;
    name: string;
    species: string;
    element: string;
    row: number;
    col: number;
    shiny?: boolean;
  }[];
  boss: { id: string; name: string; element: string };
  /** A move's name by its id (the boss card's). */
  moves: Readonly<Record<string, string>>;
  /** A player's name by their opaque owner key. */
  players: Readonly<Record<string, string>>;
}

/** Who a line is about, for its picture. */
export type LogActor =
  { kind: 'creature'; species: string; shiny: boolean } | { kind: 'boss'; id: string };

/** One line of the log. */
export interface LogLine {
  /** Stable within the log: the index of the event it came from. */
  id: number;
  text: string;
  actor: LogActor | null;
  /** The element the line is about (the attacker's, the mark's), for its icon; null for none. */
  element: string | null;
  /** The number that landed (damage; healing says `heal`). Null when the line has none. */
  amount: { value: number; heal: boolean } | null;
  /** The hit was a critical hit. */
  crit: boolean;
}

/** One round's lines under their heading. */
export interface LogRound {
  round: number;
  heading: string;
  lines: LogLine[];
}

/** Most creatures named in a move's announcement before "and N more". */
const NAMED = 3;

const list = (names: readonly string[]): string => {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] as string}`;
};

/** A heading for a round: "Round 3"; events before the first round (what the stage break showed) are "Before the fight". */
export const roundHeading = (round: number): string =>
  round <= 0 ? 'Before the fight' : `Round ${String(round)}`;

/** A place on the board as the board says it: "Row 1, lane 2" (the engine counts from 0). */
export const placeWords = (row: number, col: number): string =>
  `${rowNameV2(row)}, lane ${String(col + 1)}`;

/** The lines of every event that has one, grouped by round, in the order they happened. */
export function logRounds(events: readonly FightEvent[], ctx: LogContext): LogRound[] {
  const byKey = new Map(ctx.fighters.map((f) => [f.key, f]));
  const bossActor: LogActor = { kind: 'boss', id: ctx.boss.id };
  const nameOf = (key: string | null): string =>
    key === null ? ctx.boss.name : (byKey.get(key)?.name ?? 'A creature');
  const actorOf = (key: string | null): LogActor | null => {
    if (key === null) return bossActor;
    const f = byKey.get(key);
    return f === undefined
      ? null
      : { kind: 'creature', species: f.species, shiny: f.shiny === true };
  };
  const elementOf = (key: string | null): string | null =>
    key === null ? ctx.boss.element : (byKey.get(key)?.element ?? null);
  const markWords = (element: string, count: number): string =>
    `${elementName(element)} mark${count > 1 ? ` ×${String(count)}` : ''}`;

  const rounds: LogRound[] = [];
  const add = (index: number, round: number, line: Omit<LogLine, 'id'>): void => {
    let group = rounds[rounds.length - 1];
    if (group === undefined || group.round !== round) {
      group = { round, heading: roundHeading(round), lines: [] };
      rounds.push(group);
    }
    group.lines.push({ id: index, ...line });
  };
  const plain = (
    text: string,
    actor: LogActor | null,
    element: string | null,
    amount: LogLine['amount'] = null,
    crit = false,
  ): Omit<LogLine, 'id'> => ({ text, actor, element, amount, crit });

  const lineOf = (b: BoardEvent): Omit<LogLine, 'id'> | null => {
    switch (b.type) {
      case 'announce': {
        const at = b.slots.map(([row, col]) => {
          const who = ctx.fighters.find((f) => f.row === row && f.col === col);
          return who === undefined ? placeWords(row, col) : `${who.name} (${placeWords(row, col)})`;
        });
        const shown = at.slice(0, NAMED);
        const more = at.length - shown.length;
        const move = ctx.moves[b.move] ?? 'A move';
        return plain(
          `${move} will land on ${list(more > 0 ? [...shown, `${String(more)} more`] : shown)}`,
          bossActor,
          ctx.boss.element,
        );
      }
      case 'hit': {
        const from = nameOf(b.from);
        const to = nameOf(b.to);
        const element = elementOf(b.from);
        const actor = actorOf(b.from);
        if (b.dodged) return plain(`${to} dodges ${from}'s hit`, actorOf(b.to), element);
        if (b.blocked) return plain(`${to} blocks ${from}'s hit`, actorOf(b.to), element);
        if (b.by !== undefined) {
          return plain(`${nameOf(b.by)} takes ${from}'s hit for ${to}`, actorOf(b.by), element, {
            value: b.damage,
            heal: false,
          });
        }
        const how = b.bonus === true ? ' (bonus)' : '';
        return plain(
          `${from} hits ${to}${how}${b.crit ? ', a critical hit' : ''}`,
          actor,
          element,
          { value: b.damage, heal: false },
          b.crit,
        );
      }
      case 'cover':
        return plain(
          b.byKnack === true
            ? `${nameOf(b.guard)} wards ${nameOf(b.who)}, saving ${String(b.prevented)}`
            : `${nameOf(b.guard)} guards ${nameOf(b.who)}, saving ${String(b.prevented)}`,
          actorOf(b.guard),
          elementOf(b.guard),
        );
      case 'boost':
        return plain(
          `${nameOf(b.by)} boosts ${nameOf(b.who)}'s next hit by ${String(Math.round(b.bp / 100))}%`,
          actorOf(b.by),
          elementOf(b.by),
        );
      case 'counter':
        return plain(`${nameOf(b.from)} strikes back`, actorOf(b.from), elementOf(b.from), {
          value: b.damage,
          heal: false,
        });
      case 'mark':
        return plain(
          `${ctx.boss.name} now has ${markWords(b.element, b.stacks)}${b.sealed ? ', sealed' : ''}`,
          bossActor,
          b.element,
        );
      case 'shed':
        return plain(
          `${ctx.boss.name} sheds ${list(b.marks.map((m) => `${elementName(m)}`))}`,
          bossActor,
          b.marks[0] ?? null,
        );
      case 'fizzle':
        if (b.state === 'on') {
          return plain(
            `${ctx.boss.name} fizzles: no reactions until its next turn`,
            bossActor,
            null,
          );
        }
        if (b.state === 'blocked') {
          return plain(
            `${nameOf(b.by ?? null)} cannot cash the ${elementName(b.mark ?? '')} mark`,
            actorOf(b.by ?? null),
            b.mark ?? null,
          );
        }
        return null;
      case 'reaction': {
        const trigger = elementOf(b.by);
        const name = trigger === null ? null : reactionName(b.mark, trigger);
        return plain(
          `${nameOf(b.by)} cashes ${markWords(b.mark, b.spent)}${name === null ? '' : `: ${name}`}`,
          actorOf(b.by),
          b.mark,
          b.split === true ? null : { value: b.bonus, heal: false },
        );
      }
      case 'heal':
        return plain(
          b.by === undefined || b.by === b.who
            ? `${nameOf(b.who)} heals`
            : `${nameOf(b.by)} heals ${nameOf(b.who)}`,
          actorOf(b.by ?? b.who),
          elementOf(b.by ?? b.who),
          { value: b.amount, heal: true },
        );
      case 'knockout':
        return plain(`${nameOf(b.who)} is knocked out`, actorOf(b.who), elementOf(b.who));
      case 'silence':
        return plain(
          `${nameOf(b.who)} is silenced for ${String(b.turns)} ${b.turns === 1 ? 'turn' : 'turns'}`,
          actorOf(b.who),
          elementOf(b.who),
        );
      case 'boggedDown':
        return b.stacks > 0
          ? plain(`${ctx.boss.name} is bogged down (×${String(b.stacks)})`, bossActor, null)
          : null;
      case 'escalation':
        return b.phaseNext
          ? plain(`${ctx.boss.name} will change its pattern next round`, bossActor, null)
          : null;
      case 'resistance': {
        const element = b.element ?? b.reaction;
        return element === undefined
          ? null
          : plain(`${ctx.boss.name} resists ${elementName(element)}`, bossActor, element);
      }
      case 'action':
        return plain(
          `${ctx.players[b.by] ?? 'Someone'} calls ${ACTION_NAMES[b.kind]}${
            b.row === undefined ? '' : ` for ${rowNameV2(b.row)}`
          }`,
          null,
          null,
        );
      case 'end':
        return plain(
          b.won
            ? `${ctx.boss.name} falls`
            : b.wiped
              ? 'Every creature is knocked out'
              : 'The fight ends',
          bossActor,
          null,
        );
      // Bookkeeping the board draws and the player needs no line for:
      // - round, bossTurn: the start of a round or of the boss's turn after a row (the heading says the round).
      // - intercept: a Guard steps in; the hit that follows names it (`by`) and says so in its own line.
      // - sure: a Knack's cue that the boss cannot dodge this creature's hits; only a missing "dodges" shows it.
      // - forgo: a creature's Knack gives up its hit on purpose (not a stun or a skipped turn: silence has its own
      //   line); what the Knack does instead (a mark, a Store) follows and has its own line.
      // - store: a Knack's counter (Heat, Calm) changed.
      case 'round':
      case 'bossTurn':
      case 'intercept':
      case 'sure':
      case 'forgo':
      case 'store':
        return null;
    }
  };

  events.forEach((event, index) => {
    if (event.board === undefined) return;
    const line = lineOf(event.board);
    if (line !== null) add(index, event.round, line);
  });
  return rounds;
}
