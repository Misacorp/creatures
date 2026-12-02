/**
 * The finale's reveal on the Arena (the raid canvas): the moment the whole week builds to, centred over the board. It is built on the
 * game's reveal parts (`ui/RevealShell`: the card, its sequence and `RevealLater`, so the rewards come in after the boss and the
 * Essence counts up, with no motion at all for a player who prefers reduced motion). From the top: the boss (beaten if the finale was
 * cleared, standing if it held) and its headline, one line on how it ended when the numbers are in, the rewards large, and one gold
 * action, "Watch replay". It closes with the X.
 *
 * The scoreboard and the other numbers stay where they were: the finale's row in the Weekend drawer's Results opens the full card.
 * The old Raid page (`RevealCard`) keeps its own result card.
 */
import { useEffect } from 'preact/hooks';
import { finaleProgress } from './raid-progress';
import type { RaidReveal, RaidView } from './raid-api';
import { revealHeadline, revealLine } from './finale-reveal-view';
import { Rewards } from './RaidSummaryParts';
import { useSummaryNumbers } from './RaidSummary';
import type { SummaryBoss } from './raid-summary-view';
import { bossSprite } from './sprites/creature-sprites';
import { Sprite } from './sprites/Sprite';
import { ActionButton } from './ui/ActionButton';
import { CloseButton } from './ui/CloseButton';
import { OutcomeBadge, RevealLater, RevealShell, useRevealSequence } from './ui/RevealShell';

export function FinaleReveal({
  reveal,
  busy,
  afterAction,
  season = null,
  boss = null,
  onDismiss,
}: {
  reveal: Pick<RaidReveal, 'cleared' | 'essence'> &
    Partial<Pick<RaidReveal, 'week' | 'rankChange' | 'festivalGrant' | 'enraged'>>;
  busy: boolean;
  /** Where the finale's numbers are asked for (the caller's party in that finale), and the replay button. */
  afterAction: { week: string; party: number; onReplay?: () => void };
  /** The raid page's week and its place in the season, for the season pips. */
  season?: { weekId: string; season: RaidView['season'] } | null;
  /** The finale's boss (`summaryBoss`), for its picture and name; null when not known. */
  boss?: SummaryBoss | null;
  /** The X: the reveal was seen. */
  onDismiss: () => void;
}) {
  const { stats, rewards } = useSummaryNumbers({
    week: afterAction.week,
    party: afterAction.party,
    phase: 'finale',
    paid: {
      essence: reveal.essence,
      festivalGrant: reveal.festivalGrant ?? null,
      rankChange: reveal.rankChange ?? null,
      progress: finaleProgress({ week: afterAction.week, rankChange: reveal.rankChange }, season),
    },
  });
  const { frame, done } = useRevealSequence(reveal.essence);
  // Escape closes it, as the crate's reveal does.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !busy) onDismiss();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [busy, onDismiss]);
  // The boss of the page; a week the page no longer shows has it from the numbers (v2 names its boss there).
  const found = stats.value?.rules === 2 ? stats.value.stats.boss : null;
  const name = boss?.name ?? found?.name ?? null;
  const sprite = bossSprite(boss?.id ?? found?.id ?? '');
  const line = revealLine(stats.value);
  return (
    <RevealShell
      id="finale-reveal"
      pix
      status
      class="finale-reveal"
      title={revealHeadline(name, reveal.cleared)}
      badge={<OutcomeBadge cleared={reveal.cleared} />}
      hero={<CloseButton label="Close" class="fr-close" disabled={busy} onClick={onDismiss} />}
      footer={
        afterAction.onReplay === undefined ? (
          <></>
        ) : (
          <div class="fr-action">
            <ActionButton label="Watch replay" large wide onClick={afterAction.onReplay} />
          </div>
        )
      }
    >
      {sprite !== undefined && (
        <div class={reveal.cleared ? 'fr-boss beaten' : 'fr-boss'} aria-hidden="true">
          <Sprite sprite={sprite} scale={5} />
        </div>
      )}
      {line !== null && <p class="fr-line prose">{line}</p>}
      <RevealLater done={done}>
        <Rewards rewards={{ ...rewards, essence: done ? reveal.essence : frame.count }} big />
      </RevealLater>
    </RevealShell>
  );
}
