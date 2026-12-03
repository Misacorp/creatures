import { useMemo, useState } from 'preact/hooks';
import { content, gearBase, gearContent } from '@creatures/game';
import { CreatureHead } from '../../CreatureHead';
import { SAMPLE_STATE, sampleCreature } from '../../creature-card-sample';
import { shinyPalette } from '../../art';
import type { WornGear } from '../../gear-types';
import { wornSprite } from '../../worn-gear';
import stateFixture from '../../fixtures/collection-state.json';
import { parseGameState, type Creature } from '../../api';
import { CreatureProgress } from '../../CreatureProgress';
import { TreatBox } from '../../TreatBox';
import { AbilityChip } from '../../AbilityChip';
import { BossCard } from '../../BossCard';
import { RaidTimeline } from '../../RaidTimeline';
import { RoomBand } from '../../AppHead';
import { Hud } from '../../Hud';
import { incomeLoader } from '../income-sample';
import { LivingRoom, sceneOf } from '../../LivingRoom';
import { LoungeSwap } from '../../LoungeSwap';
import { loungeSample } from '../../creature-card-sample';
import { SmallCreature } from '../../SmallCreature';
import { GearList } from '../../GearList';
import { sampleItem } from '../../creature-page/bag-sample';
import type { PhaseResultView, ReadinessBand, RaidView } from '../../raid-api';
import { READINESS_BANDS } from '../../raid-api';
import { turnChips } from '../../replay';
import { Sprite } from '../../sprites/Sprite';
import type { RoomPhase, RoomScene } from '../../sprites/room-art';
import type { Resident } from '../../room-data';
import { creatureSpriteOrFallback } from '../../sprites/creature-sprites';
import { TurnStrip } from '../../ui/TurnStrip';
import { CreatureFigure, type PaletteTint } from '../../ui/CreatureFigure';
import { boardTurnSteps } from '../../BossCardV2';
import { raidV2Sample } from '../raid-v2-sample';
import {
  BOSS_IDS,
  GEAR_BASE_IDS,
  NONE,
  RARITIES,
  ROOM_SELF_ID,
  SAMPLE_RAID,
  SPECIES_IDS,
  creatureInfoFor,
  sampleResidents,
  speciesLabel,
  withClaims,
  type RoomClaims,
} from '../data';
import { bool, num, str } from '../props';
import type { Entry, Props } from '../types';

function bandOf(value: string): ReadinessBand | null {
  return READINESS_BANDS.find((b) => b === value) ?? null;
}

/** The sample Festival week with the boss, rank, season, HP and readiness the page asks for. */
function bossView(p: Props): RaidView {
  const id = str(p, 'boss');
  const def = content.bosses.find((b) => b.id === id);
  const rank = num(p, 'rank');
  const effective = rank === 0 ? 1 : Math.max(1, bool(p, 'festival') ? rank - 3 : rank);
  // The chosen boss's own moves (the ones in play at the week's rank), as the server sends them.
  const gimmicks =
    def === undefined
      ? SAMPLE_RAID.boss.gimmicks
      : def.gimmicks
          .filter((g) => g.fromRank === undefined || g.fromRank <= effective)
          .map((g) => ({
            id: g.id,
            name: g.name,
            ...(g.fromRank === undefined ? {} : { fromRank: g.fromRank }),
          }));
  return {
    ...SAMPLE_RAID,
    boss: {
      ...SAMPLE_RAID.boss,
      id,
      name: def?.name ?? id,
      element: def?.element ?? 'spark',
      turnOrder: def?.turnOrder ?? SAMPLE_RAID.boss.turnOrder,
      gimmicks,
    },
    festival: bool(p, 'festival'),
    festivalCreature: bool(p, 'festival') ? 'hearthshell' : null,
    rank: rank === 0 ? null : rank,
    effectiveRank: rank === 0 ? null : Math.max(1, bool(p, 'festival') ? rank - 3 : rank),
    bestRank: num(p, 'bestRank') === 0 ? null : num(p, 'bestRank'),
    party:
      SAMPLE_RAID.party === null
        ? null
        : {
            ...SAMPLE_RAID.party,
            bossHp: bool(p, 'showHp') ? { max: num(p, 'hpMax'), current: num(p, 'hpNow') } : null,
            readiness: bandOf(str(p, 'readiness')),
          },
  };
}

const bossCard: Entry = {
  name: 'BossCard',
  file: 'apps/activity/src/BossCard.tsx',
  group: 'Creatures & game pieces',
  description:
    "The boss of the week on the Raid tab: its art, name, Boss Rank, how ready your team looks, element, this week's HP as a bar with the numbers on it, icons for its turn order and tricks (tap an icon for details) and the Phase 2 counter-move.",
  controls: {
    boss: { kind: 'select', options: BOSS_IDS },
    rank: { kind: 'number', min: 0, max: 30 },
    bestRank: { kind: 'number', min: 0, max: 30 },
    festival: { kind: 'toggle' },
    readiness: { kind: 'select', options: [NONE, ...READINESS_BANDS] },
    showHp: { kind: 'toggle' },
    hpNow: { kind: 'number', min: 0, max: 100000 },
    hpMax: { kind: 'number', min: 1, max: 100000 },
  },
  defaults: {
    boss: 'storm-sovereign',
    rank: 6,
    bestRank: 5,
    festival: false,
    readiness: 'even',
    showHp: true,
    hpNow: 7000,
    hpMax: 10000,
  },
  presets: [
    { name: 'Normal week', props: {} },
    { name: 'Festival week', props: { festival: true } },
    {
      name: 'First week (no rank)',
      props: { rank: 0, bestRank: 0, readiness: NONE, showHp: false },
    },
    { name: 'Strong team, boss nearly dead', props: { readiness: 'strong', hpNow: 400 } },
    { name: 'Long shot', props: { readiness: 'long_shot', hpNow: 10000 } },
    {
      name: 'Big numbers (written short on the bar)',
      props: { hpNow: 42023, hpMax: 50233 },
    },
    { name: 'Cinder Wyrm', props: { boss: 'cinder-wyrm' } },
    { name: 'Old Bogback', props: { boss: 'old-bogback' } },
    { name: 'Old Bogback, rank 8 (every move)', props: { boss: 'old-bogback', rank: 8 } },
  ],
  render: (p) => <BossCard view={bossView(p)} />,
};

/** The sample week with the season week and the next event the page asks for. */
const KILLS = ['none', 'stage 1', 'stage 2'] as const;

/** A stage result row for the timeline's tick. */
const stageResult = (phase: 'phase1' | 'phase2', cleared: boolean): PhaseResultView => ({
  phase,
  at: 1,
  cleared,
  rounds: 5,
  bossHpMax: 100,
  bossHpStart: 100,
  bossHpEnd: 0,
  damage: 100,
  reactions: 2,
  top: [],
  essence: 12,
  rankChange: null,
  festivalGrant: null,
});

/** A combat v2 week whose boss fell in stage 1 or 2: no stage is left, the finale has no result. */
function killedView(kill: 'stage 1' | 'stage 2'): RaidView {
  const { view } = raidV2Sample({
    slot: 1,
    players: 4,
    stagesPlayed: 0,
    mine: 3,
    bestShareBp: 0,
    knockedOut: false,
    swaps: 'none',
    determinationBp: 0,
  });
  if (view.v2 === undefined || view.party === null) return view;
  const one = kill === 'stage 1';
  return {
    ...view,
    next: one ? { event: 'phase2', at: view.schedule.phase2 } : null,
    v2: { ...view.v2, nextStage: 4, stagesPlayed: one ? 1 : 2 },
    party: {
      ...view.party,
      results: one
        ? [stageResult('phase1', true)]
        : [stageResult('phase1', false), stageResult('phase2', true)],
    },
  };
}

function timelineView(p: Props): RaidView {
  const kill = KILLS.find((k) => k === str(p, 'killedIn'));
  if (kill === 'stage 1' || kill === 'stage 2') return killedView(kill);
  const week = num(p, 'seasonWeek');
  const next = str(p, 'next');
  const event = (['phase1', 'phase2', 'finale'] as const).find((e) => e === next);
  return {
    ...SAMPLE_RAID,
    season: week === 0 ? null : { index: 595, week },
    next: event === undefined ? null : { event, at: SAMPLE_RAID.schedule[event] },
  };
}

const raidTimeline: Entry = {
  name: 'RaidTimeline',
  file: 'apps/activity/src/RaidTimeline.tsx',
  group: 'Creatures & game pieces',
  description:
    'The first section of the Raid tab: the week as four steps with the one thing to do now, ticks on the phases already fought, and the five season pips with "Week 3 / 5 this season" under them (tap it for what a season is).',
  controls: {
    seasonWeek: { kind: 'number', min: 0, max: 5 },
    next: { kind: 'select', options: ['phase1', 'phase2', 'finale', NONE] },
    killedIn: { kind: 'select', options: KILLS },
  },
  defaults: { seasonWeek: 3, next: 'phase1', killedIn: 'none' },
  presets: [
    { name: 'Week 3 of the season', props: {} },
    { name: 'First week of the season', props: { seasonWeek: 1 } },
    { name: 'Festival week (the last pip)', props: { seasonWeek: 5 } },
    { name: 'No season (an old week: no pips)', props: { seasonWeek: 0 } },
    { name: 'Phase 2 comes next', props: { next: 'phase2' } },
    { name: 'The week is over (nothing next)', props: { next: NONE } },
    {
      name: 'Combat v2: the boss fell in stage 1 (later steps read "Boss down")',
      props: { killedIn: 'stage 1' },
    },
    {
      name: 'Combat v2: the boss fell in stage 2 (the finale reads "Boss down")',
      props: { killedIn: 'stage 2' },
    },
  ],
  render: (p) => (
    <RaidTimeline
      view={timelineView(p)}
      serverNow={SAMPLE_RAID.serverNow}
      finale="before"
      owned={9}
      onAct={() => undefined}
      onReplay={() => undefined}
    />
  ),
};

function AbilityDemo({ p }: { p: Props }) {
  const [picked, setPicked] = useState<{ abilityId: string; chosen: boolean }>({
    abilityId: SAMPLE_RAID.you.ability?.abilityId ?? 'shield-wall',
    chosen: false,
  });
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const team = SAMPLE_RAID.you.team?.creatures ?? [];
  const abilities = SAMPLE_RAID.you.abilities.map((a) => {
    const target = a.creatureId ?? 'basic';
    return { ...a, autoFire: !off.has(target) };
  });
  return (
    <AbilityChip
      you={{ ability: picked, abilities }}
      current={picked}
      abilities={abilities}
      team={team}
      editable={bool(p, 'editable')}
      busy={bool(p, 'busy')}
      onPick={(abilityId) => {
        setPicked({ abilityId, chosen: true });
      }}
      onAutoFire={(target, on) => {
        setOff((current) => {
          const next = new Set(current);
          if (on) next.delete(target);
          else next.add(target);
          return next;
        });
      }}
    />
  );
}

const abilityChip: Entry = {
  name: 'AbilityChip',
  file: 'apps/activity/src/AbilityChip.tsx',
  group: 'Creatures & game pieces',
  description:
    'The "Abilities: Auto" chip on the Raid tab: it says in a few words what the player set up for the finale and opens the basic ability pick and the Auto fire switches.',
  controls: { editable: { kind: 'toggle' }, busy: { kind: 'toggle' } },
  defaults: { editable: true, busy: false },
  presets: [
    { name: 'Editable', props: {} },
    { name: 'Locked (finale started)', props: { editable: false } },
    { name: 'Busy', props: { busy: true } },
  ],
  render: (p) => <AbilityDemo p={p} />,
};

const smallCreature: Entry = {
  name: 'SmallCreature',
  file: 'apps/activity/src/SmallCreature.tsx',
  group: 'Creatures & game pieces',
  description:
    "A small creature picture that opens the creature popover when tapped: its name, level, role and element as tags. It is on trip banners, results and the fight stage's roll call.",
  controls: {
    species: { kind: 'select', options: SPECIES_IDS },
    name: { kind: 'text', maxLength: 20 },
    level: { kind: 'number', min: 1, max: 30 },
    scale: { kind: 'number', min: 1, max: 10 },
    shiny: { kind: 'toggle' },
    first: { kind: 'toggle' },
    lounge: { kind: 'toggle' },
  },
  defaults: {
    species: 'cindle',
    name: 'Cindle',
    level: 8,
    scale: 5,
    shiny: false,
    first: false,
    lounge: false,
  },
  presets: [
    { name: 'Cindle', props: {} },
    { name: 'Nicknamed', props: { species: 'zipmouse', name: 'Sparky' } },
    { name: 'High level', props: { level: 30 } },
    { name: 'Big', props: { scale: 10 } },
    { name: 'Every tag', props: { shiny: true, first: true, lounge: true, species: 'splashet' } },
  ],
  render: (p) => (
    <SmallCreature
      id="wb-creature"
      info={{
        ...creatureInfoFor(
          str(p, 'species'),
          str(p, 'name') || speciesLabel(str(p, 'species')),
          num(p, 'level'),
        ),
        ...(bool(p, 'shiny') ? { shiny: true } : {}),
        ...(bool(p, 'first') ? { firstOnServer: true } : {}),
        ...(bool(p, 'lounge') ? { loungeXp: 34 } : {}),
      }}
    >
      <Sprite sprite={creatureSpriteOrFallback(str(p, 'species'))} scale={num(p, 'scale')} />
    </SmallCreature>
  ),
};

const TURN_NAMES = ['Alpha', 'Beta', 'Gamma', 'Delta'] as const;
const PLACES = [NONE, '1', '2', '3', '4'] as const;

/** The strip for four creatures at one moment: who acts now, and who is knocked out. */
function turnStripDemo(p: Props) {
  const ids = TURN_NAMES.map((_, i) => `wb-turn-${String(i + 1)}`);
  const place = (key: string): string | undefined => {
    const n = PLACES.indexOf(str(p, key) as (typeof PLACES)[number]);
    return n > 0 ? ids[n - 1] : undefined;
  };
  const acting = place('acting');
  const out = place('out');
  const actedBefore = acting === undefined ? [] : ids.slice(0, ids.indexOf(acting));
  const chips = turnChips(
    ids,
    { actor: acting ?? null, acted: actedBefore, knockedOut: [] },
    (id) => TURN_NAMES[ids.indexOf(id)] ?? id,
    { knockedOut: (id) => id === out },
  );
  return <TurnStrip chips={chips} label="Turn order" />;
}

/** The v2 raid board's strip: one round as row 1, boss, row 2, boss, row 3, boss, with the move icons on the boss's steps. */
function boardRoundDemo(p: Props) {
  const { view } = raidV2Sample({
    slot: num(p, 'slot'),
    players: 4,
    stagesPlayed: 0,
    mine: 0,
    bestShareBp: 0,
    knockedOut: false,
    swaps: 'none',
  });
  const v2 = view.v2;
  if (v2 === undefined) return null;
  return (
    <TurnStrip chips={boardTurnSteps(v2.card, v2.rows)} label="One round: the rows and the boss" />
  );
}

const turnStrip: Entry = {
  name: 'TurnStrip',
  file: 'apps/activity/src/ui/TurnStrip.tsx',
  group: 'Creatures & game pieces',
  description:
    "The strip of who acts in what order: a chip for each creature, the one acting now outlined, the ones that acted dimmed and a knocked-out one struck through (the fight stage writes the order under the creatures instead, so only the v2 raid board shows the strip). On the v2 raid board's boss card it reads one round: row 1, boss, row 2, boss, row 3, boss, and a boss step carries the pictures of the moves due on it with how often each is due; the Round control switches to it.",
  controls: {
    round: { kind: 'select', options: ['creatures', 'the boss round (v2 board)'] },
    slot: { kind: 'number', min: 1, max: 15 },
    acting: { kind: 'select', options: PLACES },
    out: { kind: 'select', options: PLACES },
  },
  defaults: { round: 'creatures', slot: 1, acting: '2', out: NONE },
  presets: [
    { name: 'The boss round, slot 1 (three rows)', props: { round: 'the boss round (v2 board)' } },
    {
      name: 'The boss round, slot 3 (two rows)',
      props: { round: 'the boss round (v2 board)', slot: 3 },
    },
    { name: 'Second acting', props: {} },
    { name: 'Last acting', props: { acting: '4' } },
    { name: 'One knocked out', props: { acting: '3', out: '2' } },
    { name: 'Before the first turn', props: { acting: NONE } },
  ],
  render: (p) => (str(p, 'round') === 'creatures' ? turnStripDemo(p) : boardRoundDemo(p)),
};

const gearList: Entry = {
  name: 'GearList',
  file: 'apps/activity/src/GearList.tsx',
  group: 'Creatures & game pieces',
  description:
    "A creature's gear as a list, the one way gear is shown in full (the creature page, the configurator, a living room creature's popover): a row per slot on an ink panel, each worn item with its picture, name, rarity and slot badges and its lines; Empty for an open slot, the level for one not open yet. Tappable: each open slot is one button that opens its picker. Locked: read only. The popover lists only what is worn.",
  controls: {
    item: { kind: 'select', options: GEAR_BASE_IDS },
    rarity: { kind: 'select', options: RARITIES },
    itemLevel: { kind: 'number', min: 1, max: 20 },
    level: { kind: 'number', min: 1, max: 30 },
    locked: { kind: 'toggle' },
    wornOnly: { kind: 'toggle' },
  },
  defaults: {
    item: GEAR_BASE_IDS[0] ?? 'trail-cap',
    rarity: 'rare',
    itemLevel: 8,
    level: 10,
    locked: false,
    wornOnly: false,
  },
  presets: [
    { name: 'One item, a slot empty and one not open yet', props: {} },
    { name: 'Epic, item level 20', props: { itemLevel: 20, rarity: 'epic', level: 20 } },
    { name: 'Festival', props: { item: 'festival-hearth-scarf' } },
    { name: 'Locked', props: { locked: true } },
    {
      name: "A living room creature's popover (only what is worn)",
      props: { locked: true, wornOnly: true },
    },
  ],
  render: (p) => {
    const baseId = str(p, 'item');
    const slot = gearBase(baseId)?.slot ?? 'hat';
    const rarity = RARITIES.find((r) => r === str(p, 'rarity')) ?? 'common';
    const itemLevel = num(p, 'itemLevel');
    const lines = sampleItem('demo', baseId, rarity, itemLevel, []).lines.map((l) => l.text);
    return (
      <GearList
        level={num(p, 'level')}
        worn={[{ baseId, slot, rarity, itemLevel, lines }]}
        emptySlots={!bool(p, 'wornOnly')}
        onPick={bool(p, 'locked') ? undefined : () => undefined}
      />
    );
  },
};

const NO_REF = { current: null };
const ROOM_PHASES: readonly RoomPhase[] = ['day', 'twilight', 'night'];

const ROOM_CLAIMS: readonly RoomClaims[] = ['none', 'collide'];

/**
 * The living room with your own creature movable: a move is kept here, as the game keeps it in its
 * state (the claim is the moment you dropped it), and everyone else's claims are fixed.
 */
function RoomDemo({
  residents,
  movable,
  titleRow,
  scene,
}: {
  residents: readonly Resident[];
  movable: boolean;
  titleRow: boolean;
  scene: RoomScene;
}) {
  const [spot, setSpot] = useState<Resident['spot']>(
    residents.find((r) => r.userId === ROOM_SELF_ID)?.spot ?? null,
  );
  const shown = residents.map((r) => (r.userId === ROOM_SELF_ID ? { ...r, spot } : r));
  // "Swap" in your own creature's popover opens the lounge swap, with the workbench's lounge sample.
  const [swapping, setSwapping] = useState(false);
  const onSwap = (): void => {
    setSwapping(true);
  };
  const swap = swapping && (
    <LoungeSwap
      state={loungeSample()}
      onPick={() => {
        setSwapping(false);
      }}
      onClose={() => {
        setSwapping(false);
      }}
    />
  );
  const onMove = movable
    ? (spotId: string): void => {
        setSpot({ id: spotId, at: Date.now() });
      }
    : undefined;
  // With the HUD it is drawn as the app draws it: a band as wide as the window under the HUD.
  return (
    <>
      {titleRow ? (
        <>
          <Hud
            title="Creatures"
            balances={{ bait: 52, essence: 52 }}
            loadLedger={incomeLoader('typical')}
            helpRef={NO_REF}
            onHelp={() => undefined}
          />
          <RoomBand
            room={{
              residents: shown,
              selfId: ROOM_SELF_ID,
              instanceId: 'workbench',
              scene,
              onSwap,
              ownLoungeXp: 34,
              trophy: ROOM_TROPHY,
              ...(onMove === undefined ? {} : { onMove }),
            }}
          />
        </>
      ) : (
        <LivingRoom
          residents={shown}
          selfId={ROOM_SELF_ID}
          instanceId="workbench"
          scene={scene}
          onSwap={onSwap}
          ownLoungeXp={34}
          trophy={ROOM_TROPHY}
          {...(onMove === undefined ? {} : { onMove })}
        />
      )}
      {swap}
    </>
  );
}

/** The trophy shelf's medal table: a few players, the workbench viewer among them. */
const ROOM_TROPHY = {
  board: [
    { userId: 'wb-aino', name: 'Aino', gold: 6, silver: 2, bronze: 3 },
    { userId: ROOM_SELF_ID, name: 'You', gold: 4, silver: 5, bronze: 1 },
    { userId: 'wb-eero', name: 'Eero', gold: 1, silver: 3, bronze: 6 },
    { userId: 'wb-kaisa', name: 'Kaisa', gold: 0, silver: 1, bronze: 2 },
  ],
  selfId: ROOM_SELF_ID,
  onOpen: () => undefined,
};

const livingRoom: Entry = {
  name: 'LivingRoom',
  file: 'apps/activity/src/LivingRoom.tsx',
  group: 'Creatures & game pieces',
  description:
    'The pixel living room at the top of the app: every player who has the Activity open sits in a spot with their lounging creature (tap one for its popover). With "titleRow" on the HUD is above it, as in the game (the place name, the currencies and "?"). Use the width switcher: wide shows the whole room centred, a phone width scrolls it sideways (mouse drag, or swipe) and pans it slowly when left alone. With "movable" on, drag your own creature ("You") to an empty spot (mouse: press and move; touch: hold, then move), or open its popover and use Move to pick a spot with the keyboard.',
  controls: {
    players: { kind: 'number', min: 1, max: 24 },
    oneBusy: { kind: 'toggle' },
    titleRow: { kind: 'toggle' },
    phase: { kind: 'select', options: ROOM_PHASES },
    movable: { kind: 'toggle' },
    claims: { kind: 'select', options: ROOM_CLAIMS },
  },
  defaults: {
    players: 4,
    oneBusy: false,
    titleRow: true,
    phase: 'night',
    movable: false,
    claims: 'none',
  },
  presets: [
    { name: 'Alone', props: { players: 1 } },
    { name: '4 players', props: {} },
    { name: 'Full room (16)', props: { players: 16 } },
    { name: 'Overflow (20, 16 shown)', props: { players: 20 } },
    { name: 'One all-busy note', props: { oneBusy: true } },
    { name: 'Day', props: { phase: 'day' } },
    { name: 'Twilight', props: { phase: 'twilight' } },
    { name: 'No HUD', props: { titleRow: false } },
    { name: 'Drag your own creature', props: { movable: true } },
    {
      name: 'Claims collide (older wins)',
      props: { players: 6, claims: 'collide', movable: true },
    },
  ],
  render: (p) => {
    const claims = ROOM_CLAIMS.find((x) => x === str(p, 'claims')) ?? 'none';
    const residents = withClaims(sampleResidents(num(p, 'players'), bool(p, 'oneBusy')), claims);
    const phase = ROOM_PHASES.find((x) => x === str(p, 'phase')) ?? 'night';
    return (
      <RoomDemo
        // A new set of residents starts from their own claims.
        key={`${String(num(p, 'players'))}:${String(bool(p, 'oneBusy'))}:${claims}`}
        residents={residents}
        movable={bool(p, 'movable')}
        titleRow={bool(p, 'titleRow')}
        scene={sceneOf(phase)}
      />
    );
  },
};

const PROGRESS_STATES = [
  'growing',
  'waiting for Bronze (ready)',
  'waiting for Bronze (short)',
  'waiting for Silver (trips)',
  'evolution',
  'top level',
] as const;

/** A creature of a real server answer, put at the state of growth the page asks for. */
function progressCreature(p: Props): Creature {
  const base = parseGameState(stateFixture).creatures[0] as Creature;
  const state = str(p, 'state');
  const level = num(p, 'level');
  const exp = num(p, 'exp');
  const plain = {
    ...base,
    level,
    exp,
    ribbon: null,
    waiting: false,
    treatCost: 3 + Math.ceil(level / 2),
  };
  const bronze = {
    id: 'bronze',
    level: 10,
    parts: { scrap: 6, 'tide-shard': 2 },
    trips: 0,
    tripsDone: 0,
  } as const;
  const silver = {
    id: 'silver',
    level: 20,
    parts: { scrap: 15, 'tide-shard': 5, glimmer: 1 },
    trips: 5,
    tripsDone: 2,
  } as const;
  switch (state) {
    case 'waiting for Bronze (ready)':
      return {
        ...plain,
        level: 10,
        expNeeded: 340,
        waiting: true,
        nextUnlock: { level: 13, name: 'Charm' },
        ribbon: { ...bronze, ready: true },
      };
    case 'waiting for Bronze (short)':
      return {
        ...plain,
        level: 10,
        expNeeded: 340,
        waiting: true,
        nextUnlock: { level: 13, name: 'Charm' },
        ribbon: { ...bronze, ready: false },
      };
    case 'waiting for Silver (trips)':
      return {
        ...plain,
        level: 20,
        expNeeded: 1_000,
        waiting: true,
        nextUnlock: { level: 25, name: 'Talent slot 3' },
        ribbon: { ...silver, ready: false },
      };
    case 'evolution':
      return {
        ...plain,
        level: 15,
        expNeeded: 600,
        waiting: true,
        nextUnlock: { level: 20, name: 'Talent slot 2' },
        evolution: { toSpecies: 'cindle', level: 15, essence: 0, available: false },
      };
    case 'top level':
      return { ...plain, level: 30, expNeeded: null, exp: 0, nextUnlock: null };
    default:
      return { ...plain, expNeeded: 100 + level * 20, nextUnlock: { level: 7, name: 'Scarf' } };
  }
}

function ProgressDemo({ p }: { p: Props }) {
  const creature = useMemo(
    () => progressCreature(p),
    [str(p, 'state'), num(p, 'level'), num(p, 'exp')],
  );
  return (
    <div class="creature-card" style={{ maxWidth: '390px' }}>
      <CreatureProgress creature={creature} busy={bool(p, 'busy')} onRibbon={() => undefined} />
    </div>
  );
}

const creatureProgress: Entry = {
  name: 'CreatureProgress',
  file: 'apps/activity/src/CreatureProgress.tsx',
  group: 'Creatures & game pieces',
  description:
    'A creature growth block on its card: the experience bar towards the next level, one line under it with what the next level brings ("Scarf at 7"), and at level 10 or 20 the ribbon button with its cost in materials and what is still missing. Shown here at the width of a phone.',
  controls: {
    state: { kind: 'select', options: PROGRESS_STATES },
    level: { kind: 'number', min: 1, max: 30 },
    exp: { kind: 'number', min: 0, max: 400 },
    busy: { kind: 'toggle' },
  },
  defaults: { state: 'growing', level: 5, exp: 60, busy: false },
  presets: [
    { name: 'Growing', props: {} },
    {
      name: 'Waiting for the Bronze Ribbon, ready',
      props: { state: 'waiting for Bronze (ready)' },
    },
    {
      name: 'Waiting for the Bronze Ribbon, short of parts',
      props: { state: 'waiting for Bronze (short)' },
    },
    {
      name: 'Waiting for the Silver Ribbon, needs trips',
      props: { state: 'waiting for Silver (trips)' },
    },
    { name: 'Waiting to evolve', props: { state: 'evolution' } },
    { name: 'Top level', props: { state: 'top level' } },
  ],
  render: (p) => <ProgressDemo p={p} />,
};

function TreatDemo({ p }: { p: Props }) {
  const [checked, setChecked] = useState(false);
  const who = str(p, 'who');
  return (
    <div style={{ maxWidth: '390px' }}>
      <TreatBox
        cost={num(p, 'cost')}
        bait={num(p, 'bait')}
        checked={checked}
        disabled={bool(p, 'disabled')}
        times={num(p, 'times')}
        help={!bool(p, 'listed')}
        listed={bool(p, 'listed')}
        onChange={setChecked}
        {...(who === '' ? {} : { who })}
      />
    </div>
  );
}

const treatBox: Entry = {
  name: 'TreatBox',
  file: 'apps/activity/src/TreatBox.tsx',
  group: 'Creatures & game pieces',
  description:
    'The one row "Pack a treat for Cindle", a switch with the treat icon, the multiplier ("2x") and the Bait cost as a badge, where a creature is sent on a trip, put in the dungeon team or given a Workshop job. A treat doubles the experience of that one activity (more on some Boon days). Short of Bait the cost is red, and a tap shakes the row and says "Not enough Bait" in place of the name for 3 seconds. Listed: one of the dungeon team\'s rows under its "Treats" heading (just the name, no "?"; see DungeonSetup).',
  controls: {
    cost: { kind: 'number', min: 1, max: 30 },
    bait: { kind: 'number', min: 0, max: 100 },
    who: { kind: 'text', maxLength: 20 },
    times: { kind: 'number', min: 2, max: 4 },
    disabled: { kind: 'toggle' },
    listed: { kind: 'toggle' },
  },
  defaults: { cost: 5, bait: 40, who: 'Cindle', times: 2, disabled: false, listed: false },
  presets: [
    { name: 'Enough Bait', props: {} },
    { name: 'Not enough Bait (tap the switch)', props: { bait: 2 } },
    { name: 'No name (a single creature screen)', props: { who: '' } },
    { name: 'Disabled while an action runs', props: { disabled: true } },
    { name: 'A Boon day: the treat gives 3x', props: { times: 3 } },
    { name: 'A 20-letter nickname', props: { who: 'Sir Wobblesnout III', cost: 18 } },
    { name: 'Listed: a dungeon team row (name only)', props: { listed: true } },
  ],
  render: (p) => <TreatDemo p={p} />,
};

const HAT_IDS: readonly string[] = [
  NONE,
  ...gearContent.bases.filter((b) => b.slot === 'hat').map((b) => b.id),
];
const SCARF_IDS: readonly string[] = [
  NONE,
  ...gearContent.bases.filter((b) => b.slot === 'scarf').map((b) => b.id),
];
const CHARM_IDS: readonly string[] = [
  NONE,
  ...gearContent.bases.filter((b) => b.slot === 'charm').map((b) => b.id),
];

/** The worn items the controls ask for, one per slot (the rarity and item level do not change the look). */
function wornFromProps(p: Props): WornGear[] {
  const pick = (slot: WornGear['slot']): WornGear[] => {
    const baseId = str(p, slot);
    return baseId === NONE
      ? []
      : [{ id: `wb-${slot}`, baseId, slot, rarity: 'rare', itemLevel: 10 }];
  };
  return [...pick('hat'), ...pick('scarf'), ...pick('charm')];
}

function WornDemo({ p }: { p: Props }) {
  const gear = wornFromProps(p);
  const shiny = bool(p, 'shiny');
  if (bool(p, 'gallery')) {
    return (
      <p class="worn-gallery">
        {SPECIES_IDS.map((id) => {
          const colours = shiny ? shinyPalette(id) : undefined;
          return (
            <Sprite
              key={id}
              sprite={wornSprite(id, gear) ?? creatureSpriteOrFallback(id)}
              scale={num(p, 'scale')}
              alt={id}
              {...(colours === undefined ? {} : { palette: colours })}
            />
          );
        })}
      </p>
    );
  }
  const creature: Creature = {
    ...sampleCreature('growing'),
    species: str(p, 'species'),
    shiny,
    gear,
  };
  return (
    <CreatureHead
      creature={creature}
      state={{ ...SAMPLE_STATE, loungerId: null, loungeXp: {} }}
      nameId="wb-worn-name"
    />
  );
}

const WORN_BARE = { hat: NONE, scarf: NONE, charm: NONE } as const;
const WORN_NEUTRAL = { hat: 'trail-cap', scarf: 'woolen-wrap', charm: 'trail-charm' } as const;
const WORN_SET = {
  hat: 'watchmans-cap',
  scarf: 'watchmans-cloak',
  charm: 'watchmans-whistle',
} as const;
const WORN_ELEMENT = {
  hat: 'emberkeepers-crown',
  scarf: 'stormcallers-mantle',
  charm: 'mossy-charm',
} as const;

/** The workbench's stand-in for a room's tint: every colour pulled halfway to dusk blue (`CreatureFigure`'s `tint` hook). */
const duskTint: PaletteTint = (colours) => {
  const mix = (hex: string): string => {
    const n = Number.parseInt(hex.slice(1), 16);
    const half = (v: number, to: number): number => Math.round((v + to) / 2);
    const out =
      (half((n >> 16) & 255, 0x3b) << 16) | (half((n >> 8) & 255, 0x2f) << 8) | half(n & 255, 0x6e);
    return `#${out.toString(16).padStart(6, '0')}`;
  };
  return Object.fromEntries(Object.entries(colours).map(([key, hex]) => [key, mix(hex)]));
};

const creatureFigure: Entry = {
  name: 'CreatureFigure',
  file: 'apps/activity/src/ui/CreatureFigure.tsx',
  group: 'Creatures & game pieces',
  description:
    "The one picture of a creature: its sprite with the gear it wears, its Shiny colours when it is Shiny, and optionally a ground shadow one row below the feet (a placeholder ellipse until the art's shadow-s, shadow-m and shadow-l land), an idle bob, a blink and the honour ribbon. Everything that draws a creature uses it.",
  controls: {
    species: { kind: 'select', options: SPECIES_IDS },
    shiny: { kind: 'toggle' },
    hat: { kind: 'select', options: HAT_IDS },
    tint: { kind: 'select', options: ['none', 'dusk'] },
    shadow: { kind: 'toggle' },
    bob: { kind: 'toggle' },
    life: { kind: 'toggle' },
    honour: { kind: 'number', min: 0, max: 3 },
    scale: { kind: 'number', min: 1, max: 10 },
  },
  defaults: {
    species: 'cindle',
    shiny: false,
    hat: NONE,
    tint: 'none',
    shadow: true,
    bob: false,
    life: true,
    honour: 0,
    scale: 6,
  },
  presets: [
    { name: 'With a shadow', props: {} },
    { name: 'No shadow', props: { shadow: false } },
    { name: 'Shiny', props: { species: 'splashet', shiny: true } },
    { name: 'Wearing a hat', props: { hat: 'wanderers-hat' } },
    { name: 'Silver honour', props: { honour: 2 } },
    { name: 'Room tint (dusk)', props: { tint: 'dusk' } },
  ],
  render: (p) => (
    <CreatureFigure
      {...(str(p, 'tint') === 'dusk' ? { tint: duskTint } : {})}
      creature={{
        id: 'wb-figure',
        species: str(p, 'species'),
        shiny: bool(p, 'shiny'),
        gear: wornFromProps({ ...p, scarf: NONE, charm: NONE }),
      }}
      scale={num(p, 'scale')}
      shadow={bool(p, 'shadow')}
      bob={bool(p, 'bob')}
      life={bool(p, 'life')}
      honour={num(p, 'honour')}
      alt={str(p, 'species')}
    />
  ),
};

const creatureHead: Entry = {
  name: 'CreatureHead',
  file: 'apps/activity/src/CreatureHead.tsx',
  group: 'Creatures & game pieces',
  description:
    "The top of a creature (the portrait, the name and the tags), with the gear it wears drawn on its sprite: a hat on the head top, a scarf or mantle under the mouth and a charm on the belly, each in the item's own tint (set pieces have gold trim). The face is never covered. The gallery switch shows every species in the same outfit.",
  controls: {
    species: { kind: 'select', options: SPECIES_IDS },
    hat: { kind: 'select', options: HAT_IDS },
    scarf: { kind: 'select', options: SCARF_IDS },
    charm: { kind: 'select', options: CHARM_IDS },
    shiny: { kind: 'toggle' },
    gallery: { kind: 'toggle' },
    scale: { kind: 'number', min: 2, max: 6 },
  },
  defaults: { species: 'cindle', ...WORN_NEUTRAL, shiny: false, gallery: false, scale: 4 },
  presets: [
    { name: 'All three slots, neutral pieces', props: {} },
    { name: 'A set (Watchman): gold trim', props: { ...WORN_SET } },
    { name: 'Element pieces: ember hat, spark mantle, grove charm', props: { ...WORN_ELEMENT } },
    { name: 'Nothing worn', props: { ...WORN_BARE } },
    {
      name: 'Tall ears: Zipmouse, hat between the ears',
      props: { species: 'zipmouse', hat: 'wanderers-hat' },
    },
    { name: 'Antlers: Thornbuck', props: { species: 'thornbuck', ...WORN_SET } },
    { name: 'Shiny', props: { species: 'splashet', shiny: true, ...WORN_ELEMENT } },
    { name: 'Gallery: every species, neutral pieces', props: { gallery: true } },
    { name: 'Gallery: every species, a set', props: { gallery: true, ...WORN_SET } },
    {
      name: 'Gallery: pointed hat, mantle and bell',
      props: { gallery: true, hat: 'pouncers-cap', scarf: 'bark-shawl', charm: 'hearth-bell' },
    },
  ],
  render: (p) => <WornDemo p={p} />,
};

export const creatureEntries: readonly Entry[] = [
  creatureHead,
  creatureFigure,
  livingRoom,
  bossCard,
  raidTimeline,
  abilityChip,
  smallCreature,
  creatureProgress,
  treatBox,
  turnStrip,
  gearList,
];
