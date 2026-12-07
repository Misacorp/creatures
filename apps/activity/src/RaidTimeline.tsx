import { useState } from 'preact/hooks';
import type { FinaleWindow } from './live';
import type { PhaseResultView, RaidPhaseId, RaidView } from './raid-api';
import { nowAction, type NowTarget } from './raid-now';
import { scheduleSteps, withEarlyKill } from './raid-time';
import { earlyKillStage, stepMarks, toggleMark } from './raid-timeline';
import { SeasonPips } from './SeasonPips';
import { SayLine } from './ui/CountBadge';

/**
 * The top of the Raid tab: the week as four steps (Preparation, Phase 1, Phase 2, Finale; Stage 1 and Stage 2 on a combat v2 week), the one
 * thing to do now, ticks on the phases that have been fought, and where the week sits in the
 * season (the pips). A tap on a tick opens that
 * phase's short result; the full after-action card waits until the finale is over.
 */
export function RaidTimeline({
  view,
  serverNow,
  finale,
  owned,
  onAct,
  onReplay,
  bare = false,
}: {
  view: RaidView;
  serverNow: number;
  finale: FinaleWindow;
  /** How many creatures the player owns (one who owns fewer than three cannot place three). */
  owned: number;
  /** The player tapped the "what to do now" button. */
  onAct: (target: NowTarget) => void;
  onReplay: (phase: RaidPhaseId) => void;
  /**
   * Only the week's steps and season pips: no heading, no "what to do now" block and no result line under the steps (the raid canvas's
   * Weekend drawer, whose now line and stage rows say those). Absent: the card as it always was.
   */
  bare?: boolean;
}) {
  const [open, setOpen] = useState<RaidPhaseId | null>(null);
  // A boss that fell in stage 1 or 2 leaves the later steps unplayed: they read "Boss down", not a time that never comes.
  const steps = withEarlyKill(
    scheduleSteps(view.schedule, view.next, view.timezone, view.rules),
    earlyKillStage(view),
  );
  const action = nowAction(view, finale, serverNow, owned);
  const results = view.party?.results ?? [];
  const marks = stepMarks(results, view.rules);
  const opened: PhaseResultView | undefined = results.find((r) => r.phase === open);
  const openedMark = opened === undefined ? undefined : marks[opened.phase];
  return (
    <section
      class="raid-section raid-timeline"
      aria-labelledby={bare ? undefined : 'raid-schedule-heading'}
      aria-label={bare ? 'This week' : undefined}
    >
      {!bare && <h3 id="raid-schedule-heading">This week</h3>}
      {!bare && (
        <div class={`now-action now-${action.kind}`}>
          {action.target === null ? (
            <p class="now-text" role="status" aria-live="off">
              <strong class="pix">{action.label}</strong>
            </p>
          ) : (
            <button
              type="button"
              class="primary now-button"
              onClick={() => {
                onAct(action.target ?? 'placement');
              }}
            >
              {action.label}
            </button>
          )}
          {action.detail !== null && <p class="muted small now-detail">{action.detail}</p>}
        </div>
      )}
      <ol class="schedule">
        {steps.map((step) => {
          const mark = marks[step.event];
          return (
            <li
              key={step.event}
              class={`schedule-step ${step.state}`}
              aria-current={step.state === 'now' ? 'step' : undefined}
            >
              <span class="schedule-title">{step.title}</span>
              <span class="schedule-when">
                {step.until === null ? step.when : `${step.when} to ${step.until}`}
              </span>
              {mark !== undefined && (
                <button
                  type="button"
                  class={mark.cleared ? 'step-mark cleared tap-44' : 'step-mark missed tap-44'}
                  aria-label={mark.label}
                  aria-expanded={open === mark.phase}
                  onClick={() => {
                    setOpen((current) => toggleMark(current, mark.phase));
                  }}
                >
                  <span aria-hidden="true">{mark.glyph}</span>
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <SeasonPips season={view.season} />
      {!bare && openedMark !== undefined && opened !== undefined && (
        <p class="schedule-result" role="status">
          <span>
            <SayLine say={openedMark.summary} />
          </span>
          {/* A combat v2 stage has no replay screen yet (the stage playback is a later part). */}
          {view.rules !== 2 && (
            <>
              {' '}
              <button
                type="button"
                class="link-button"
                onClick={() => {
                  onReplay(opened.phase);
                }}
              >
                Watch replay
              </button>
            </>
          )}
        </p>
      )}
    </section>
  );
}
