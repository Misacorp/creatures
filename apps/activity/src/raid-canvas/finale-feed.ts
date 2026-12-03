/**
 * What the raid canvas needs of the live finale: its newest snapshot and its one input (`fire`, `hold`, `unhold`). The screen gives its own
 * (`useLiveFinaleV2`, the same data the full-screen finale reads) or the workbench gives a fixture.
 */
import type { LiveSnapshotV2 } from '../fight-v2-api';
import { roundAt, type Playing } from './playing';

export interface FinaleFeed {
  snapshot: LiveSnapshotV2 | null;
  busy: boolean;
  actionError: string | null;
  act: (key: string, action: 'fire' | 'hold' | 'unhold', row?: number) => void;
}

type Clocked = Pick<LiveSnapshotV2, 'status' | 'startsAt' | 'roundMs' | 'nextRoundAt' | 'rounds'>;

/**
 * The live finale as a playing window: the one clock the now line and the order bar both read. Null until the fight is live.
 * (The snapshot's own `round` is only as new as the last poll; the clock is what the player sees counting.)
 */
export function finalePlaying(snapshot: Clocked | null, serverNow: number): Playing | null {
  if (snapshot === null || snapshot.status !== 'live') return null;
  const startsAt = snapshot.startsAt ?? serverNow;
  return {
    stage: 3,
    startsAt,
    roundMs: snapshot.roundMs,
    nextRoundAt: snapshot.nextRoundAt,
    endsAt: startsAt + snapshot.roundMs * snapshot.rounds,
  };
}

/** The round the order bar speaks of: the clock's round (what the now line says), never behind the snapshot's own. */
export function finaleRound(
  snapshot: Clocked & Pick<LiveSnapshotV2, 'round'>,
  now: number,
): number {
  const playing = finalePlaying(snapshot, now);
  return playing === null
    ? snapshot.round
    : Math.max(snapshot.round, roundAt(playing, now, snapshot.rounds));
}
