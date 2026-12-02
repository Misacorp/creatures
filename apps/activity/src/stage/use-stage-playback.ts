/**
 * The one playback path of a v2 stage: the fight's setup folded into its beats, then played by `usePlaybackV2`. The raid canvas's scene
 * (`raid-canvas/play.tsx`), the Cave's room (`cave-canvas/CavePlayback.tsx`) and the replay page (`ReplayV2.tsx`) all play through this, so
 * the fold and its memoising live once. It decides nothing about pace: each caller passes its own (`REPLAY_PACE`, a live budget, none).
 */
import type { FightEvent } from '@creatures/engine/v2';
import { useMemo } from 'preact/hooks';
import { foldSetupOf, stageModelOf, type StageModel } from '../fight-v2';
import type { FightCreatureV2 } from '../fight-v2-api';
import type { BossCardV2 } from '../raid-v2-api';
import { usePlaybackV2, type PlaybackArgs, type PlaybackV2 } from '../use-playback-v2';

export interface StagePlaybackArgs extends Omit<PlaybackArgs, 'model' | 'events'> {
  fighters: readonly FightCreatureV2[];
  card: BossCardV2;
  /** The boss's HP when the fight begins. */
  bossHpStart: number;
  events: readonly FightEvent[];
}

export interface StagePlayback {
  model: StageModel;
  playback: PlaybackV2;
  /** How many events have landed at the playback's beat (for the log's text so far). */
  shown: number;
}

export function useStagePlayback(args: StagePlaybackArgs): StagePlayback {
  const { fighters, card, bossHpStart, events, ...rest } = args;
  const model = useMemo(
    () => stageModelOf(foldSetupOf({ fighters, card, bossHpStart }), events),
    [fighters, card, bossHpStart, events],
  );
  const playback = usePlaybackV2({ ...rest, model, events });
  const shown = playback.beat === 0 ? 0 : (model.beats[playback.beat - 1]?.to ?? 0);
  return { model, playback, shown };
}
