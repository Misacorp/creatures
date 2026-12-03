import { combatV2 } from '@creatures/game/combat-v2';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SAMPLE_GEAR } from '../../creature-card-sample';
import { CurrencyPile } from '../../CurrencyPile';
import { ItemTile } from '../../ItemTile';
import { ActionButton } from '../../ui/ActionButton';
import { BulkBar } from '../../ui/BulkBar';
import { CheckMark } from '../../ui/CheckMark';
import { InUseMark } from '../../ui/InUseMark';
import { ChoiceButton, ChoiceList } from '../../ui/ChoiceList';
import { CountStepper } from '../../ui/CountStepper';
import { KeywordText } from '../../ui/KeywordText';
import { FoldRow } from '../../ui/FoldRow';
import { DrillHead } from '../../ui/DrillHead';
import { LiveRegion } from '../../ui/LiveRegion';
import { PlaybackControls } from '../../ui/PlaybackControls';
import { PreviewStatus } from '../../ui/PreviewStatus';
import { PanHint } from '../../ui/PanHint';
import { forgetAll } from '../../ui/pan-hint-logic';
import { ScrollHint } from '../../ui/ScrollHint';
import { SelectMenu } from '../../ui/SelectMenu';
import { Switch } from '../../ui/Switch';
import { ToggleButton } from '../../ui/ToggleButton';
import type { Speed } from '../../replay';
import { INCOME_CASES, incomeLoader } from '../income-sample';
import { bool, num, str } from '../props';
import type { Entry, Props } from '../types';

function ToggleDemo({ p }: { p: Props }) {
  const initial = bool(p, 'pressed');
  const [pressed, setPressed] = useState(initial);
  useEffect(() => {
    setPressed(initial);
  }, [initial]);
  return (
    <>
      <ToggleButton
        pressed={pressed}
        onToggle={() => {
          setPressed((v) => !v);
        }}
        {...(bool(p, 'controlsRegion') ? { controls: 'wb-region' } : {})}
      >
        {str(p, 'text')}
      </ToggleButton>
      {bool(p, 'controlsRegion') && pressed && (
        <p id="wb-region" class="muted">
          The region this button shows.
        </p>
      )}
    </>
  );
}

const toggleButton: Entry = {
  name: 'ToggleButton',
  file: 'apps/activity/src/ui/ToggleButton.tsx',
  group: 'Controls',
  description:
    'A button that is on or off, gold when on; it is the 2x speed button of replays and the show/hide buttons of lists. Tap it in the preview.',
  controls: {
    pressed: { kind: 'toggle' },
    text: { kind: 'text', maxLength: 30 },
    controlsRegion: { kind: 'toggle' },
  },
  defaults: { pressed: false, text: '2×', controlsRegion: false },
  presets: [
    { name: 'Off', props: { pressed: false } },
    { name: 'On', props: { pressed: true } },
    { name: 'Shows a region', props: { text: 'Show details', controlsRegion: true } },
  ],
  render: (p) => <ToggleDemo p={p} />,
};

function SwitchDemo({ p }: { p: Props }) {
  const initial = bool(p, 'on');
  const [on, setOn] = useState(initial);
  useEffect(() => {
    setOn(initial);
  }, [initial]);
  const label = str(p, 'label');
  return (
    <>
      <Switch on={on} onChange={setOn} label={label} disabled={bool(p, 'disabled')} />
      <p class="muted small">
        Both states and a disabled one side by side (the knob has the same gap to the edge in each):
      </p>
      <div class="action-row">
        <Switch on={false} onChange={() => undefined} label="Off" />
        <Switch on onChange={() => undefined} label="On" />
        <Switch on onChange={() => undefined} label="Disabled" disabled />
      </div>
    </>
  );
}

const switchEntry: Entry = {
  name: 'Switch',
  file: 'apps/activity/src/ui/Switch.tsx',
  group: 'Controls',
  description:
    'A small pixel switch with a label (a real button, role switch): the Compare switch of the item picker. The knob sits at the left when off and at the right when on, with the same gap to the edge in both. Tap it in the preview.',
  controls: {
    on: { kind: 'toggle' },
    disabled: { kind: 'toggle' },
    label: { kind: 'text', maxLength: 30 },
  },
  defaults: { on: false, disabled: false, label: 'Compare' },
  presets: [
    { name: 'Off', props: { on: false } },
    { name: 'On', props: { on: true } },
    { name: 'Disabled', props: { on: true, disabled: true } },
  ],
  render: (p) => <SwitchDemo p={p} />,
};

function FoldRowDemo({ p }: { p: Props }) {
  const initial = bool(p, 'open');
  const [open, setOpen] = useState(initial);
  useEffect(() => {
    setOpen(initial);
  }, [initial]);
  const rows = Math.max(0, Math.floor(num(p, 'rows')));
  return (
    <>
      <FoldRow
        open={open}
        controls="fold-demo"
        onToggle={() => {
          setOpen(!open);
        }}
      >
        {str(p, 'label')}
      </FoldRow>
      {open && (
        <div id="fold-demo">
          {Array.from({ length: rows }, (_, i) => (
            <p class="muted small" key={i}>
              Folded row {i + 1}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

const foldRow: Entry = {
  name: 'FoldRow',
  file: 'apps/activity/src/ui/FoldRow.tsx',
  group: 'Controls',
  description:
    'A quiet fold for a group the player rarely needs: a centred label between two dashed lines, like a divider. A real button (aria-expanded, no icon) with a 44 px tall hit area; the caller draws the folded rows after it. Used for the creatures under a level in the job wizard. Tap it in the preview.',
  controls: {
    open: { kind: 'toggle' },
    label: { kind: 'text', maxLength: 80 },
    rows: { kind: 'number', min: 0, max: 6 },
  },
  defaults: { open: false, label: '3 more creatures need Crafting level 3', rows: 3 },
  presets: [
    { name: 'Folded', props: { open: false } },
    { name: 'Open', props: { open: true } },
    {
      name: 'Long label, wraps at 360 px',
      props: {
        open: false,
        label: 'Seven more creatures need Crafting level 3 or higher for this job',
      },
    },
  ],
  render: (p) => <FoldRowDemo p={p} />,
};

function PlaybackDemo({ p }: { p: Props }) {
  const [playing, setPlaying] = useState(bool(p, 'playing'));
  const [speed, setSpeed] = useState<Speed>(1);
  const wanted = bool(p, 'playing');
  useEffect(() => {
    setPlaying(wanted);
  }, [wanted]);
  return (
    <PlaybackControls
      label="Replay controls"
      playing={playing}
      finished={bool(p, 'finished')}
      speed={speed}
      skipLabel={str(p, 'skipLabel')}
      skipDisabled={bool(p, 'skipDisabled')}
      onPlayPause={() => {
        setPlaying((v) => !v);
      }}
      onSpeed={setSpeed}
      onSkip={() => undefined}
    />
  );
}

const playbackControls: Entry = {
  name: 'PlaybackControls',
  file: 'apps/activity/src/ui/PlaybackControls.tsx',
  group: 'Controls',
  description:
    'Play or pause, 2x speed and a skip button, under the raid replay and the dungeon playback. The buttons work in the preview.',
  controls: {
    playing: { kind: 'toggle' },
    finished: { kind: 'toggle' },
    skipLabel: { kind: 'text', maxLength: 30 },
    skipDisabled: { kind: 'toggle' },
  },
  defaults: { playing: false, finished: false, skipLabel: 'Skip to the end', skipDisabled: false },
  presets: [
    { name: 'Paused', props: {} },
    { name: 'Playing', props: { playing: true } },
    { name: 'Finished (Replay)', props: { finished: true } },
    { name: 'Skip disabled', props: { skipDisabled: true } },
  ],
  render: (p) => <PlaybackDemo p={p} />,
};

const liveRegion: Entry = {
  name: 'LiveRegion',
  file: 'apps/activity/src/ui/LiveRegion.tsx',
  group: 'Controls',
  description:
    'Text only a screen reader hears, announced politely when it changes (for example "Cindle picked up"). It is invisible, so the preview prints the text below it.',
  controls: { text: { kind: 'text', maxLength: 120 } },
  defaults: { text: 'Cindle picked up. Use the arrow keys to choose a slot.' },
  presets: [
    { name: 'Pick-up', props: {} },
    { name: 'Empty', props: { text: '' } },
  ],
  render: (p) => (
    <>
      <LiveRegion>{str(p, 'text')}</LiveRegion>
      <p class="muted small">Announced (invisible in the game): {str(p, 'text') || '(nothing)'}</p>
    </>
  ),
};

const FAILING_SYNC = {
  source: 'http',
  lastAttemptAt: 1,
  lastSyncedAt: null,
  lastError: 'timeout',
  lastDays: null,
} as const;

const currencyPile: Entry = {
  name: 'CurrencyPile',
  file: 'apps/activity/src/CurrencyPile.tsx',
  group: 'Controls',
  description:
    'The currencies button in the HUD, left of "?": the Bait and Essence balances with their pictures and numbers (large ones shortened, 12.3K). Tap it for a compact popover with the exact amounts and their glossary tags, then a short list of recent Bait income (the newest five credits with their sources; spends and Essence never show), loaded each time it opens, and a warning when the leet sync is failing. Its spoken label carries both amounts. Tap the button to see the list: the "income" control picks what the sample ledger holds.',
  controls: {
    bait: { kind: 'number', min: 0, max: 999999 },
    essence: { kind: 'number', min: 0, max: 999999 },
    income: { kind: 'select', options: INCOME_CASES },
    syncFailing: { kind: 'toggle' },
  },
  defaults: { bait: 52, essence: 52, income: 'typical', syncFailing: false },
  presets: [
    { name: 'Typical', props: {} },
    { name: 'Nothing yet', props: { bait: 0, essence: 0, income: 'nothing yet' } },
    { name: 'Rich', props: { bait: 123456, essence: 9876 } },
    { name: 'Income: only spends in the ledger', props: { income: 'only spends' } },
    { name: 'Income: loading', props: { income: 'loading' } },
    { name: 'Income: failed to load', props: { income: 'failed' } },
    { name: 'Leet sync failing', props: { syncFailing: true } },
  ],
  render: (p) => (
    <div class="wb-pop-stage">
      <CurrencyPile
        key={str(p, 'income')}
        balances={{ bait: num(p, 'bait'), essence: num(p, 'essence') }}
        loadLedger={incomeLoader(str(p, 'income'))}
        leetSync={bool(p, 'syncFailing') ? FAILING_SYNC : null}
      />
    </div>
  ),
};

function ScrollHintDemo({ p }: { p: Props }) {
  // Each press of "New content" is a new content key: the box goes back to the top and the hint starts again.
  const [version, setVersion] = useState(0);
  const lines = num(p, 'lines');
  return (
    <div class="wb-scroll-hint">
      <ScrollHint
        class="wb-scroll-hint-box"
        contentKey={`${String(version)}:${String(lines)}`}
        label="Sample content"
        focusable
        delayMs={num(p, 'delayMs')}
        speed={num(p, 'speed')}
        reducedMotion={bool(p, 'reducedMotion')}
      >
        <ul class="wb-scroll-hint-list">
          {Array.from({ length: lines }, (_, i) => (
            <li key={i}>
              Sample line {i + 1} / {lines}
            </li>
          ))}
        </ul>
      </ScrollHint>
      <button
        type="button"
        onClick={() => {
          setVersion((v) => v + 1);
        }}
      >
        New content
      </button>
    </div>
  );
}

const scrollHint: Entry = {
  name: 'ScrollHint',
  file: 'apps/activity/src/ui/ScrollHint.tsx',
  group: 'Controls',
  description:
    'A box that scrolls with no scrollbar and shows it does: after a rest (2.5 s) the content moves down very slowly to the bottom, any touch, wheel, key or focus stops it for good, and a soft fade shows while there is more below. Under reduced motion only the fade shows. It is used by the item picker\'s detail panel; "New content" starts it again from the top.',
  controls: {
    lines: { kind: 'number', min: 2, max: 60 },
    delayMs: { kind: 'number', min: 0, max: 10000, step: 100 },
    speed: { kind: 'number', min: 1, max: 200 },
    reducedMotion: { kind: 'toggle' },
  },
  defaults: { lines: 24, delayMs: 2500, speed: 12, reducedMotion: false },
  presets: [
    { name: 'Long content (the hint runs)', props: { lines: 24 } },
    { name: 'Fits (nothing happens)', props: { lines: 4 } },
    { name: 'Reduced motion (fade only)', props: { lines: 24, reducedMotion: true } },
    { name: 'Quick and fast', props: { lines: 40, delayMs: 500, speed: 60 } },
  ],
  render: (p) => <ScrollHintDemo p={p} />,
};

function PanHintDemo({ p }: { p: Props }) {
  const box = useRef<HTMLDivElement>(null);
  // Each press of "Show the hint again" forgets that the map was scrolled and draws it new.
  const [version, setVersion] = useState(0);
  const width = num(p, 'mapWidth');
  return (
    <div class="wb-pan-hint">
      <div class="wb-pan-hint-frame" key={`${String(version)}:${String(width)}`}>
        <div ref={box} class="wb-pan-hint-box">
          <div
            class="wb-pan-hint-map"
            ref={(el) => {
              el?.style.setProperty('--wb-map-w', `${String(width)}px`);
            }}
          >
            Sample map, {width} px wide
          </div>
        </div>
        <PanHint
          target={box}
          id="workbench-sample"
          size={str(p, 'size') === 'small' ? 'small' : 'normal'}
        />
      </div>
      <button
        type="button"
        onClick={() => {
          forgetAll();
          setVersion((v) => v + 1);
        }}
      >
        Show the hint again
      </button>
    </div>
  );
}

const panHint: Entry = {
  name: 'PanHint',
  file: 'apps/activity/src/ui/PanHint.tsx',
  group: 'Controls',
  description:
    'The one cue that a map pans sideways, the same on the Expeditions world map, the valley and the living room: a soft stepped fade and a small gold arrow at each edge that has more to see. It shows only while the box really scrolls (a map that fits shows nothing), goes away for good once the player has scrolled the map (by swipe, drag, wheel or keys), and takes no taps and no focus. Under reduced motion the arrow holds still. Scroll the sample to see it go; "Show the hint again" forgets that.',
  controls: {
    mapWidth: { kind: 'number', min: 200, max: 1200, step: 50 },
    size: { kind: 'select', options: ['normal', 'small'] },
  },
  defaults: { mapWidth: 800, size: 'normal' },
  presets: [
    { name: 'Wider than the window (pans)', props: { mapWidth: 800 } },
    { name: 'Small hint', props: { mapWidth: 800, size: 'small' } },
    { name: 'Fits (no hint)', props: { mapWidth: 200 } },
  ],
  render: (p) => <PanHintDemo p={p} />,
};

const choiceList: Entry = {
  name: 'ChoiceList',
  file: 'apps/activity/src/ui/ChoiceList.tsx',
  group: 'Controls',
  description:
    "A short list of big choice buttons that each say what they do: the two options of a mystery room, the dungeon camp's moves and keepsakes, and the creatures to send home. Each has its name in the pixel font and one line under it.",
  controls: {
    choices: {
      kind: 'select',
      options: [
        'A mystery room',
        'The camp',
        'Who goes home',
        'The Knack picker',
        'The Knack picker, locked',
      ],
    },
    disabled: { kind: 'toggle' },
  },
  defaults: { choices: 'A mystery room', disabled: false },
  presets: [
    { name: 'A mystery room', props: {} },
    { name: 'The camp', props: { choices: 'The camp' } },
    { name: 'Who goes home (one knocked out)', props: { choices: 'Who goes home' } },
    { name: 'While an act is running', props: { disabled: true } },
    {
      name: 'The Knack picker (the saved one in use, keyword chips in the lines)',
      props: { choices: 'The Knack picker' },
    },
    {
      name: 'The Knack picker, locked for the weekend (greyed, a padlock)',
      props: { choices: 'The Knack picker, locked' },
    },
  ],
  covers: ['ChoiceButton'],
  render: (p) => {
    const disabled = bool(p, 'disabled');
    const rows: readonly {
      label: string;
      line: ComponentChildren;
      class?: string;
      selected?: boolean;
      inUse?: boolean;
      locked?: boolean;
    }[] =
      str(p, 'choices') === 'The Knack picker' || str(p, 'choices') === 'The Knack picker, locked'
        ? [
            {
              label: 'Brand',
              line: <KeywordText text={combatV2.knacks['steady-mark']?.text ?? ''} />,
              inUse: true,
              locked: str(p, 'choices') !== 'The Knack picker',
            },
            {
              label: 'Lead the Way',
              line: <KeywordText text={combatV2.knacks['lead-the-way']?.text ?? ''} />,
              inUse: false,
              locked: str(p, 'choices') !== 'The Knack picker',
            },
            {
              label: 'None',
              line: 'It fights without a Knack.',
              inUse: false,
              locked: str(p, 'choices') !== 'The Knack picker',
            },
          ]
        : str(p, 'choices') === 'The camp'
          ? [
              { label: 'Rest', line: 'Everyone heals a little, then the run goes on.' },
              { label: 'Take a keepsake', line: 'Pick one for this run only.' },
              { label: 'Swap a creature', line: 'Someone fresh comes in at full HP.' },
            ]
          : str(p, 'choices') === 'Who goes home'
            ? [
                { label: 'Sproutle', line: 'Level 12 · 240 / 281 HP', class: 'camp-out' },
                { label: 'Cindle', line: 'Level 11 · 0 / 190 HP', class: 'camp-out ko' },
              ]
            : [
                { label: 'Drink from the spring', line: 'Heal everyone by 30%.' },
                { label: 'Leave it alone', line: 'Nothing happens.' },
              ];
    // The real lists sit in a pixel panel (the camp, the mystery room), which gives the names their font.
    return (
      <div class="pix-panel">
        <ChoiceList label="Pick one">
          {rows.map((row) => (
            <ChoiceButton
              key={row.label}
              label={row.label}
              line={row.line}
              disabled={disabled}
              onClick={() => undefined}
              {...(row.class === undefined ? {} : { class: row.class })}
              {...(row.selected === undefined ? {} : { selected: row.selected })}
              {...(row.inUse === undefined ? {} : { inUse: row.inUse })}
              {...(row.locked === true ? { locked: true } : {})}
            />
          ))}
        </ChoiceList>
      </div>
    );
  },
};

const drillHead: Entry = {
  name: 'DrillHead',
  file: 'apps/activity/src/ui/DrillHead.tsx',
  group: 'Controls',
  description:
    "The top of a drill-in view, a choice that opens inside the same drawer or card: \"‹ Back\" at the top left, then the view's title. The item drawer's Equip on view and the dungeon camp's three steps use it; Escape goes back too (the view around it listens for it).",
  controls: {
    title: { kind: 'text', maxLength: 40 },
    backLabel: { kind: 'text', maxLength: 40 },
    level: { kind: 'select', options: ['3', '4'] },
    disabled: { kind: 'toggle' },
  },
  defaults: { title: 'Equip on', backLabel: 'to the item', level: '3', disabled: false },
  presets: [
    { name: 'In a drawer (Equip on)', props: {} },
    {
      name: 'Under a card heading (a camp step)',
      props: { title: 'Who goes home?', backLabel: 'to the camp', level: '4' },
    },
    { name: 'While an act is running', props: { disabled: true } },
  ],
  render: (p) => (
    <div class="pix-panel">
      <DrillHead
        title={str(p, 'title')}
        backLabel={str(p, 'backLabel')}
        level={str(p, 'level') === '4' ? 4 : 3}
        disabled={bool(p, 'disabled')}
        onBack={() => undefined}
      />
      <p class="muted prose">The view's own content sits under the head.</p>
    </div>
  ),
};

const previewStatus: Entry = {
  name: 'PreviewStatus',
  file: 'apps/activity/src/ui/PreviewStatus.tsx',
  group: 'Controls',
  description:
    'The quiet line a Workshop starter shows while the server works out the odds or the refund for the picked creature: "Loading..." and, when it failed, an error that says to pick again. Nothing shows once the preview is here.',
  controls: {
    status: { kind: 'select', options: ['loading', 'failed', 'ready', 'idle'] },
    what: { kind: 'text', maxLength: 30 },
  },
  defaults: { status: 'loading', what: 'the odds' },
  presets: [
    { name: 'Loading the odds', props: {} },
    { name: 'Failed', props: { status: 'failed' } },
    { name: 'The refund of a dismantle', props: { what: 'the refund' } },
    { name: 'Ready (nothing shows)', props: { status: 'ready' } },
  ],
  render: (p) => {
    const status = str(p, 'status');
    return (
      <PreviewStatus
        status={status === 'failed' || status === 'ready' || status === 'idle' ? status : 'loading'}
        what={str(p, 'what')}
      />
    );
  },
};

function ActionButtonDemo({ p }: { p: Props }) {
  const [taps, setTaps] = useState(0);
  return (
    <div>
      <ActionButton
        label={str(p, 'label')}
        detail={str(p, 'detail')}
        disabled={bool(p, 'disabled')}
        wide={bool(p, 'wide')}
        large={bool(p, 'large')}
        quiet={bool(p, 'quiet')}
        onClick={() => {
          setTaps((n) => n + 1);
        }}
      />
      <p class="muted small" role="status">
        {taps === 0 ? 'Not tapped yet.' : `Tapped ${String(taps)} time${taps === 1 ? '' : 's'}.`}
      </p>
    </div>
  );
}

const actionButton: Entry = {
  name: 'ActionButton',
  file: 'apps/activity/src/ui/ActionButton.tsx',
  group: 'Controls',
  description:
    "The big gold action button of a creature (the card's gold button and the page's ribbon, evolve and answer-a-catch buttons): the words in the heading size and an optional small detail beside them, or under them when the row is too narrow. The words are centred; with no detail nothing is drawn for it and no room is kept, so the button never has padding under its text. `wide` is the full width of its place, `large` the page's taller size, `quiet` drops the gold for an action that is one of many on a step.",
  controls: {
    label: { kind: 'text', maxLength: 40 },
    detail: { kind: 'text', maxLength: 80 },
    wide: { kind: 'toggle' },
    large: { kind: 'toggle' },
    quiet: { kind: 'toggle' },
    disabled: { kind: 'toggle' },
  },
  defaults: {
    label: 'Evolve',
    detail: '20 Essence',
    wide: true,
    large: false,
    quiet: false,
    disabled: false,
  },
  presets: [
    { name: 'With a detail (the card)', props: {} },
    { name: 'No detail (nothing under the words)', props: { detail: '' } },
    {
      name: 'Long detail, wraps at 360 px',
      props: { label: 'Earn Bronze Ribbon', detail: '6 scrap and 2 Ember shards · 1 more' },
    },
    {
      name: 'Very long detail',
      props: {
        label: 'Answer waiting catches',
        detail: '3 waiting: Cindle, Mistnewt and a very long species name',
      },
    },
    { name: 'Disabled, with the reason', props: { detail: 'Away on a trip', disabled: true } },
    { name: 'Disabled, no detail', props: { detail: '', disabled: true } },
    { name: 'Large (the page), with a detail', props: { large: true } },
    { name: 'Large (the page), no detail', props: { large: true, detail: '' } },
    { name: 'Not wide (as wide as its words)', props: { wide: false } },
    {
      name: "Quiet (not the step's gold action)",
      props: { quiet: true, label: 'Take off', detail: '' },
    },
  ],
  render: (p) => <ActionButtonDemo p={p} />,
};

const bulkBar: Entry = {
  name: 'BulkBar',
  file: 'apps/activity/src/ui/BulkBar.tsx',
  group: 'Controls',
  description:
    'The bulk actions bar of a page where several things can be selected (the Workshop bag): an X that clears the selection and leaves the mode, "N selected", and the page\'s actions as buttons (today only Dismantle; later ones slot in beside it). It is part of the page\'s section, not a bar of the frame: it sticks to the bottom of the window above the dock while the list scrolls. Escape inside it clears too. A short hint after the count says why an action is off.',
  controls: {
    count: { kind: 'number', min: 1, max: 60 },
    hint: { kind: 'text', maxLength: 60 },
    second: { kind: 'toggle' },
  },
  defaults: { count: 3, hint: '', second: false },
  presets: [
    { name: 'Three selected, Dismantle', props: {} },
    { name: 'One selected', props: { count: 1 } },
    { name: 'Sixty selected', props: { count: 60 } },
    { name: 'Two actions (a later one beside Dismantle)', props: { second: true } },
    { name: 'With a hint', props: { hint: 'Nobody is free.' } },
  ],
  render: (p) => (
    <BulkBar
      count={num(p, 'count')}
      hint={str(p, 'hint') === '' ? null : str(p, 'hint')}
      onClear={() => undefined}
    >
      {bool(p, 'second') && <button type="button">Sort out</button>}
      <button type="button" class="primary">
        Dismantle
      </button>
    </BulkBar>
  ),
};

/** A bag tile with the checkbox in its corner, in a list that is selecting (so the box shows without a hover). */
function SelectCheckDemo({ p }: { p: Props }) {
  const [chosen, setChosen] = useState(bool(p, 'chosen'));
  useEffect(() => {
    setChosen(bool(p, 'chosen'));
  }, [bool(p, 'chosen')]);
  const item = SAMPLE_GEAR.items.find((i) => i.equippedOn === null) ?? SAMPLE_GEAR.items[0];
  if (item === undefined) return null;
  return (
    <ul
      class={`item-grid bag-grid select-grid${bool(p, 'selecting') ? ' selecting' : ''}`}
      aria-label="One tile"
    >
      <ItemTile
        item={item}
        label="A sample item"
        selected={false}
        choice={{
          chosen,
          holding: false,
          onCheck: () => {
            setChosen((now) => !now);
          },
          checkLabel: 'Select the sample item',
        }}
        onSelect={() => undefined}
      />
    </ul>
  );
}

const selectCheck: Entry = {
  name: 'SelectCheck',
  file: 'apps/activity/src/ui/SelectCheck.tsx',
  group: 'Controls',
  description:
    'The checkbox in the top left corner of a tile in a list where several things can be selected (the Workshop bag; shown here on a bag tile): a small square box with the pixel check when chosen, in a button only a little larger, so the rest of the tile still opens the card. It shows on hover for a mouse and on every tile while selecting; the button itself never flashes or sinks. The gestures around it come from useSelectGrid.',
  controls: {
    chosen: { kind: 'toggle' },
    selecting: { kind: 'toggle' },
  },
  defaults: { chosen: true, selecting: true },
  presets: [
    { name: 'Chosen', props: {} },
    { name: 'Not chosen, while selecting', props: { chosen: false } },
    { name: 'Not selecting (shows on hover only)', props: { chosen: false, selecting: false } },
  ],
  render: (p) => <SelectCheckDemo p={p} />,
};

const selectMenu: Entry = {
  name: 'SelectMenu',
  file: 'apps/activity/src/ui/SelectMenu.tsx',
  group: 'Controls',
  description:
    'The small menu a right click (or the menu key) opens on a tile of a list where several things can be selected: Inspect opens the card, Select (or Deselect) changes the selection. It sits at the pointer inside the window; a click or scroll outside, or Escape, closes it. An extra for a mouse: every action has another way.',
  controls: {
    chosen: { kind: 'toggle' },
  },
  defaults: { chosen: false },
  presets: [
    { name: 'On a thing not chosen', props: {} },
    { name: 'On a chosen thing (Deselect)', props: { chosen: true } },
  ],
  render: (p) => (
    <SelectMenu
      x={40}
      y={40}
      chosen={bool(p, 'chosen')}
      name="Kelp cap"
      onInspect={() => undefined}
      onSelect={() => undefined}
      onClose={() => undefined}
    />
  ),
};

function CountStepperDemo({ p }: { p: Props }) {
  const [value, setValue] = useState(num(p, 'value'));
  return (
    <CountStepper
      label="pieces"
      value={value}
      min={1}
      max={num(p, 'max')}
      onChange={setValue}
      disabled={bool(p, 'disabled')}
    />
  );
}

const countStepper: Entry = {
  name: 'CountStepper',
  file: 'apps/activity/src/ui/CountStepper.tsx',
  group: 'Controls',
  description:
    'A small whole-number control: a minus button, the number, a plus button, each a 44 px target. For "how many" when the number is small and exact: the Forge\u2019s order of three pieces. It stops at its smallest and biggest. Tap it in the preview.',
  controls: {
    value: { kind: 'number', min: 1, max: 20 },
    max: { kind: 'number', min: 1, max: 20 },
    disabled: { kind: 'toggle' },
  },
  defaults: { value: 3, max: 10, disabled: false },
  presets: [
    { name: 'Three of ten', props: {} },
    { name: 'At the smallest', props: { value: 1 } },
    { name: 'At the biggest', props: { value: 10 } },
    { name: 'Disabled', props: { disabled: true } },
  ],
  render: (p) => <CountStepperDemo key={`${String(num(p, 'value'))}`} p={p} />,
};

const checkMark: Entry = {
  name: 'CheckMark',
  file: 'apps/activity/src/ui/CheckMark.tsx',
  group: 'Controls',
  description:
    "The game's pixel check mark in the good green: the tick of the in-use badge (InUseMark) and of the multi-select checkbox in the bag. Never a text check character, which every device draws differently.",
  controls: { scale: { kind: 'number', min: 1, max: 6 } },
  defaults: { scale: 2 },
  presets: [{ name: 'Normal size', props: {} }],
  render: (p) => <CheckMark scale={num(p, 'scale')} />,
};

const inUseMark: Entry = {
  name: 'InUseMark',
  file: 'apps/activity/src/ui/InUseMark.tsx',
  group: 'Controls',
  description:
    'The one mark for "in use": the thing worn, slotted, saved or in the team now. A pixel check on a small dark badge in the corner of its row or tile (the container is positioned). The words are for screen readers; a slot number sits beside it as plain text. Never the "picked" mark, which is the gold ring.',
  controls: {},
  defaults: {},
  presets: [{ name: 'In the corner of a row', props: {} }],
  render: () => (
    <div class="pix-panel" style={{ position: 'relative', minHeight: '3rem', padding: '0.75rem' }}>
      A row that is in use now
      <InUseMark label="In use" />
    </div>
  ),
};

export const controlEntries: readonly Entry[] = [
  checkMark,
  inUseMark,
  actionButton,
  bulkBar,
  selectCheck,
  selectMenu,
  choiceList,
  countStepper,
  drillHead,
  previewStatus,
  toggleButton,
  switchEntry,
  foldRow,
  playbackControls,
  liveRegion,
  currencyPile,
  scrollHint,
  panHint,
];
