import { RaidSummaryCard } from '../../RaidSummaryCard';
import { CountBadge } from '../../ui/CountBadge';
import { OutcomeBadge } from '../../ui/RevealShell';
import { RESULT_LAYOUT, ResultCard } from '../../ui/ResultCard';
import { SUMMARY_CASES, summaryCase } from '../raid-summary-data';
import { bool, str } from '../props';
import type { Entry } from '../types';

const CASE_NAMES = SUMMARY_CASES.map((s) => s.label);

const raidSummaryCard: Entry = {
  name: 'RaidSummaryCard',
  file: 'apps/activity/src/RaidSummaryCard.tsx',
  group: 'Loot & reveals',
  description:
    'The raid summary: the card after a raid stage and after the Sunday finale. The title with its Cleared badge on one line, the boss and how it ended (its HP bar, your place, and its attack order and moves as icons to tap), every player in a scoreboard with column headings and your row marked, three highlights, your rewards as count badges, and the older lists folded under More numbers. Shown here with sample servers of 11, 6 and 3 players; the boss and its moves come from the content.',
  controls: {
    sample: { kind: 'select', options: CASE_NAMES },
    mode: { kind: 'select', options: ['Finale card', 'In the Results list'] },
    detailsOpen: { kind: 'toggle' },
    layout: { kind: 'select', options: ['A', 'B'] },
  },
  defaults: {
    sample: CASE_NAMES[0] ?? '',
    mode: 'Finale card',
    detailsOpen: false,
    layout: RESULT_LAYOUT,
  },
  presets: [
    ...SUMMARY_CASES.map((s) => ({ name: s.label, props: { sample: s.label } })),
    {
      name: 'In the Results list (phase 2, 6 players)',
      props: { sample: 'Phase 2 cleared, 6 players', mode: 'In the Results list' },
    },
    {
      name: 'Taste RC08 B: the shared result layout (cleared)',
      props: { sample: 'Finale cleared, 11 players', layout: 'B' },
    },
    {
      name: 'Taste RC08 B: the shared result layout (not cleared)',
      props: { sample: 'Finale not cleared, 11 players', layout: 'B' },
    },
    {
      name: 'Every folded table open',
      props: { sample: 'Finale cleared, 11 players', detailsOpen: true },
    },
  ],
  render: (p) => (
    <RaidSummaryCard
      input={summaryCase(str(p, 'sample')).input}
      mode={str(p, 'mode') === 'In the Results list' ? 'result' : 'reveal'}
      id="wb-raid-summary"
      onReplay={() => undefined}
      onDismiss={str(p, 'mode') === 'In the Results list' ? undefined : () => undefined}
      detailsOpen={bool(p, 'detailsOpen')}
      layout={str(p, 'layout') === 'B' ? 'B' : 'A'}
    />
  ),
};

const resultCard: Entry = {
  name: 'ResultCard',
  file: 'apps/activity/src/ui/ResultCard.tsx',
  group: 'Loot & reveals',
  description:
    "One result, the same in every place (taste RC08, layout B, Misa's choice; the default A keeps today's three looks): the boss or the room's foe with the outcome said once, one line, the reward tiles (nothing at all when nothing was won) and one fold for the scoreboard or the route. The raid's stage and finale cards and the Cave's result use it.",
  covers: [],
  controls: { fell: { kind: 'toggle' }, rewards: { kind: 'toggle' }, fold: { kind: 'toggle' } },
  defaults: { fell: true, rewards: true, fold: true },
  presets: [
    {
      name: 'Boss held, nothing won, no fold',
      props: { fell: false, rewards: false, fold: false },
    },
  ],
  render: (p) => (
    <ResultCard
      hero={{ name: 'Tidal Colossus', fell: bool(p, 'fell') }}
      outcome={<OutcomeBadge cleared={bool(p, 'fell')} />}
      line={bool(p, 'fell') ? 'Tidal Colossus fell in round 6.' : '61% of its HP came off.'}
      rewards={
        bool(p, 'rewards') ? (
          <CountBadge icon={{ kind: 'glyph', id: 'gem' }} amount="17" size="big" />
        ) : null
      }
      fold={
        bool(p, 'fold')
          ? { title: 'Scoreboard', meta: '4', children: <p>Four players.</p> }
          : undefined
      }
    />
  ),
};

export const raidSummaryEntries: readonly Entry[] = [raidSummaryCard, resultCard];
