/** The fight log as the scene hands it to the Log drawer: the events so far, what names them, and the engine's own text (for the DEV build). */
import type { FightEvent } from '@creatures/engine/v2';
import type { LogContext } from './log-view';
import type { PlayData } from './play';

export interface FightLog {
  /** The events shown so far. */
  events: readonly FightEvent[];
  context: LogContext;
  /** The engine's own text lines of those events (the DEV build shows them under the log). */
  raw: readonly string[];
}

/** What names a stage's events: its creatures, boss, the boss card's moves and the players. */
export function logContextOf(data: PlayData): LogContext {
  return {
    fighters: data.fighters,
    boss: { id: data.boss.id, name: data.boss.name, element: data.boss.element },
    moves: Object.fromEntries(data.card.moves.map((m) => [m.id, m.name])),
    players: data.names.players,
  };
}
