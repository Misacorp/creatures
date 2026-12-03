import { creatureV2 } from '../combat-v2-view';
import type { Creature } from '../api';

/** One number of the page's Stats that a piece of gear can change. */
export interface BeatStat {
  label: string;
  value: number;
}

/** A stat the piece changed: what it was and what it is now. */
export interface BeatChange {
  label: string;
  from: number;
  to: number;
}

/** The numbers the beat compares: what the Stats table shows (HP, Attack, Speed and, under the new rules, Armour). */
export function beatStats(creature: Creature): BeatStat[] {
  const v2 = creatureV2(creature);
  if (v2 !== null) {
    const s = v2.statsV2;
    return [
      { label: 'HP', value: s.hp },
      { label: 'Attack', value: s.atk },
      { label: 'Speed', value: s.spd },
      { label: 'Armour', value: s.armour },
    ];
  }
  const s = creature.statsWithGear;
  return [
    { label: 'HP', value: s.hp },
    { label: 'Attack', value: s.atk },
    { label: 'Speed', value: s.spd },
  ];
}

/** The stats that changed between two looks, in the table's order. */
export function beatChanges(before: readonly BeatStat[], after: readonly BeatStat[]): BeatChange[] {
  const changes: BeatChange[] = [];
  for (const now of after) {
    const was = before.find((b) => b.label === now.label);
    if (was !== undefined && was.value !== now.value) {
      changes.push({ label: now.label, from: was.value, to: now.value });
    }
  }
  return changes;
}

/** The beat's length in frames and the time of one. The tile drops in the first half, the numbers tick through the second. */
export const BEAT_FRAMES = 8;
export const BEAT_STEP_MS = 110;
/** How long the end state stays before it clears itself (a tap anywhere clears it sooner). */
export const BEAT_HOLD_MS = 3000;

/** The number shown at a frame: it holds until the tile has landed (frame 4), then counts to `to` in whole steps. */
export function tickValue(from: number, to: number, frame: number): number {
  const landed = BEAT_FRAMES / 2;
  if (frame >= BEAT_FRAMES) return to;
  if (frame <= landed) return from;
  return Math.round(from + ((to - from) * (frame - landed)) / (BEAT_FRAMES - landed));
}
