/**
 * The words of the finale's reveal that come from the fight's numbers: one line on how it ended, said only when the numbers are in.
 * Pure, so it is unit-tested. A reveal whose numbers did not load, or could not be had, has no such line (it never says they are
 * missing: the moment is the boss and the rewards).
 */
import type { StatsEither } from './fight-v2-api';
import { grouped, heroLine, yourPlace } from './raid-summary-view';
import { heroLineV2 } from './RaidSummaryV2';

/** The boss's headline: "Tidal Colossus falls!" when it was cleared, "Tidal Colossus holds." when not. */
export function revealHeadline(name: string | null, cleared: boolean): string {
  const who = name ?? 'The boss';
  return cleared ? `${who} falls!` : `${who} holds.`;
}

/** How the fight ended and what the caller did, in one or two plain sentences; null when there is nothing to say. */
export function revealLine(found: StatsEither | null): string | null {
  if (found === null) return null;
  if (found.rules === 2) {
    const mine = found.stats.players.find((p) => p.you);
    const yours = mine === undefined ? '' : ` You dealt ${grouped(mine.damage)} damage.`;
    return `${heroLineV2(found.stats)}${yours}`;
  }
  const place = yourPlace(found.stats);
  const yours =
    place === null
      ? ''
      : ` You came ${String(place.row.rank)} / ${String(place.of)} with ${grouped(place.row.damage)} damage.`;
  return `${heroLine(found.stats)}${yours}`;
}
