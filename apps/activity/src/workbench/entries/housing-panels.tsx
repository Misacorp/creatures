import { useState } from 'preact/hooks';
import { SAMPLE_STATE } from '../../creature-card-sample';
import { BuildPanel } from '../../housing/BuildPanel';
import { CataloguePanel } from '../../housing/CataloguePanel';
import { GiftButton } from '../../housing/GiftButton';
import { Guestbook } from '../../housing/Guestbook';
import { MailboxPanel } from '../../housing/MailboxPanel';
import { PartPreview } from '../../housing/PartPreview';
import { SkinPicker } from '../../housing/SkinPicker';
import { SpotPicker } from '../../housing/SpotPicker';
import { StampPicker } from '../../housing/StampPicker';
import { VisitList } from '../../housing/VisitList';
import { HousePhaseContext } from '../../housing/house-phase';
import { phaseControl, phaseOf } from './housing';
import { WorkbenchPanel } from '../../housing/WorkbenchPanel';
import {
  SAMPLE_NOW,
  sampleCatalogue,
  sampleGuestbook,
  sampleHouse,
  sampleList,
  sampleOwn,
} from '../../housing/house-sample';
import { str } from '../props';
import type { Entry, Props } from '../types';

/** The housing panels on the fixed samples (`house-sample.ts`): what a player holds is the one control most of them share. */
const HOLDS = { kind: 'select', options: ['rich', 'poor', 'empty'] } as const;
const holds = (p: Props) => {
  const mode = str(p, 'holds');
  return sampleOwn(mode === 'poor' || mode === 'empty' ? mode : 'rich');
};
const none = () => undefined;
const GROUP = 'Creatures & game pieces' as const;
const FILE = 'apps/activity/src/housing/';

function BuildDemo({ p }: { p: Props }) {
  const [open, setOpen] = useState<string | null>(null);
  const house = sampleHouse();
  return (
    <BuildPanel
      house={house}
      own={holds(p)}
      busy={false}
      error={null}
      onPay={none}
      open={open}
      onOpen={setOpen}
      renderPreview={(partId, size) => <PartPreview house={house} partId={partId} size={size} />}
    />
  );
}

const buildPanel: Entry = {
  name: 'BuildPanel',
  file: `${FILE}BuildPanel.tsx`,
  group: GROUP,
  description:
    'The house’s parts as rows (a small picture, the name, a pip for each line of the price, lit when paid); a tap opens the part’s page with what is still owed and Pay in. Parts that cannot be built yet follow, muted, with their reason.',
  controls: { holds: HOLDS },
  defaults: { holds: 'rich' },
  presets: [
    { name: 'A rich player', props: {} },
    { name: 'A poor player', props: { holds: 'poor' } },
    { name: 'Holding nothing', props: { holds: 'empty' } },
  ],
  render: (p) => <BuildDemo p={p} />,
};

const workbenchPanel: Entry = {
  name: 'WorkbenchPanel',
  file: `${FILE}WorkbenchPanel.tsx`,
  group: GROUP,
  description:
    'Every blueprint the player knows as a recipe card, by set in accordions; Make crafts at once and the count beside the piece goes up.',
  controls: { holds: HOLDS },
  defaults: { holds: 'rich' },
  presets: [
    { name: 'A rich player', props: {} },
    { name: 'A poor player', props: { holds: 'poor' } },
    { name: 'No blueprints', props: { holds: 'empty' } },
  ],
  render: (p) => <WorkbenchPanel own={holds(p)} busy={false} error={null} onCraft={none} />,
};

/** The host's half of the catalogue: it holds the tile asked for (the House draws its card as a step; here the ring shows it). */
function CatalogueDemo({ state }: { state: string }) {
  const [tile, setTile] = useState<string | null>(null);
  return (
    <CataloguePanel
      catalogue={state === 'loaded' ? sampleCatalogue() : null}
      failed={state === 'failed'}
      onRetry={none}
      onTile={(next) => {
        setTile(next === null ? null : next.id);
      }}
      selectedTile={tile}
    />
  );
}

const cataloguePanel: Entry = {
  name: 'CataloguePanel',
  file: `${FILE}CataloguePanel.tsx`,
  group: GROUP,
  description:
    'Everything that exists, by kind and set, with owned and placed counts; what is not found yet is a silhouette with a one-line hint.',
  controls: { state: { kind: 'select', options: ['loaded', 'loading', 'failed'] } },
  defaults: { state: 'loaded' },
  presets: [
    { name: 'Loaded', props: {} },
    { name: 'Loading', props: { state: 'loading' } },
    { name: 'Could not load', props: { state: 'failed' } },
  ],
  render: (p) => <CatalogueDemo state={str(p, 'state')} />,
};

const spotPicker: Entry = {
  name: 'SpotPicker',
  file: `${FILE}SpotPicker.tsx`,
  group: GROUP,
  description:
    'What goes in one spot of a room: Empty, the pieces that fit (free copies first, then the ones that move here from another room), the blueprints not made yet; a bed also asks who sleeps there.',
  controls: {
    spot: { kind: 'select', options: ['floor-small-a', 'floor-large-a', 'window-a'] },
  },
  defaults: { spot: 'floor-small-a' },
  presets: [
    { name: 'A small floor spot', props: {} },
    { name: 'The big floor spot', props: { spot: 'floor-large-a' } },
    { name: 'The window', props: { spot: 'window-a' } },
  ],
  render: (p) => {
    const house = sampleHouse();
    const room = house.rooms.find((r) => r.id === 'hut:hearth') ?? house.rooms[0];
    if (room === undefined) return null;
    return (
      <SpotPicker
        room={room}
        spotId={str(p, 'spot')}
        own={sampleOwn('rich')}
        housemates={house.housemates}
        creatures={SAMPLE_STATE.creatures}
        placedIn={{ 'cosy-cupboard': 'Kitchen' }}
        busy={false}
        onPlace={none}
        onHousemate={none}
        onMake={none}
      />
    );
  },
};

const skinPicker: Entry = {
  name: 'SkinPicker',
  file: `${FILE}SkinPicker.tsx`,
  group: GROUP,
  description:
    "The wallpaper, floor, trim, ceiling, roof, walls, frame or an outdoor room's ground to choose from: None first for a trim, the ones the player has as pictures, then the ones known but not made yet; under a room pattern a row of its colours; the chosen one as a card with Use it or Make.",
  controls: {
    kind: {
      kind: 'select',
      options: ['wall', 'floor', 'trim', 'ceiling', 'roof', 'walls', 'frame', 'ground'],
    },
    holds: HOLDS,
  },
  defaults: { kind: 'wall', holds: 'rich' },
  presets: [
    { name: 'Wallpaper', props: {} },
    { name: 'Floor', props: { kind: 'floor' } },
    { name: 'Trim', props: { kind: 'trim' } },
    { name: 'Ceiling', props: { kind: 'ceiling' } },
    { name: 'Roof', props: { kind: 'roof' } },
    { name: 'Walls', props: { kind: 'walls' } },
    { name: 'Frame', props: { kind: 'frame' } },
    { name: 'The orchard ground', props: { kind: 'ground' } },
    { name: 'Wallpaper, a new player', props: { holds: 'empty' } },
  ],
  render: (p) => {
    const kind = str(p, 'kind');
    const current = {
      wall: 'paper-pinstripe:sage',
      floor: 'floor-boards:walnut',
      trim: 'trim-skirting:paint-white',
      ceiling: null,
      roof: 'thatch',
      walls: 'plaster',
      frame: null,
      ground: 'orchard-plum',
    } as const;
    const k =
      kind === 'floor' ||
      kind === 'trim' ||
      kind === 'ceiling' ||
      kind === 'roof' ||
      kind === 'walls' ||
      kind === 'frame' ||
      kind === 'ground'
        ? kind
        : 'wall';
    return (
      <SkinPicker
        kind={k}
        current={current[k]}
        room={k === 'ground' ? { kind: 'orchard', built: ['hut', 'garden', 'orchard'] } : null}
        own={holds(p)}
        busy={false}
        onPick={none}
        onMake={none}
      />
    );
  },
};

const mailboxPanel: Entry = {
  name: 'MailboxPanel',
  file: `${FILE}MailboxPanel.tsx`,
  group: GROUP,
  description:
    'The gifts waiting in the mailbox, one row per giver with its Acorns, and one Collect button that takes them all. An empty mailbox says so and has no button.',
  controls: { gifts: { kind: 'select', options: ['waiting', 'empty'] } },
  defaults: { gifts: 'waiting' },
  presets: [
    { name: 'Gifts waiting', props: {} },
    { name: 'Empty', props: { gifts: 'empty' } },
  ],
  render: (p) => (
    <MailboxPanel
      mailbox={sampleOwn(str(p, 'gifts') === 'empty' ? 'empty' : 'rich').mailbox}
      busy={false}
      onCollect={none}
    />
  ),
};

const visitList: Entry = {
  name: 'VisitList',
  file: `${FILE}VisitList.tsx`,
  group: GROUP,
  description:
    'The server’s houses as rows (the visitor’s own is not in it); a tap opens the house. Each row says what the visitor did there today.',
  controls: {
    state: { kind: 'select', options: ['loaded', 'loading', 'failed'] },
    ...phaseControl,
  },
  defaults: { state: 'loaded', phase: 'day' },
  presets: [
    { name: 'Loaded', props: {} },
    { name: 'Loaded at night', props: { phase: 'night' } },
    { name: 'Loading', props: { state: 'loading' } },
    { name: 'Could not load', props: { state: 'failed' } },
  ],
  render: (p) => (
    <HousePhaseContext.Provider value={phaseOf(p)}>
      <VisitList
        list={str(p, 'state') === 'loaded' ? sampleList() : null}
        failed={str(p, 'state') === 'failed'}
        onRetry={none}
        onOpen={none}
      />
    </HousePhaseContext.Provider>
  ),
};

const guestbook: Entry = {
  name: 'Guestbook',
  file: `${FILE}Guestbook.tsx`,
  group: GROUP,
  description: 'The latest stamps left in the house: the stamp, who left it and when.',
  controls: { entries: { kind: 'select', options: ['some', 'none'] } },
  defaults: { entries: 'some' },
  presets: [
    { name: 'Some stamps', props: {} },
    { name: 'None yet', props: { entries: 'none' } },
  ],
  render: (p) => (
    <Guestbook entries={str(p, 'entries') === 'none' ? [] : sampleGuestbook()} now={SAMPLE_NOW} />
  ),
};

const stampPicker: Entry = {
  name: 'StampPicker',
  file: `${FILE}StampPicker.tsx`,
  group: GROUP,
  description:
    'A visitor’s stamp, pinned like a place’s one action: “Leave a stamp” opens a dropdown of the stamps they hold; choosing one leaves it at once. Once used, or with no stamp held, it is a calm line, never a disabled button.',
  controls: { used: { kind: 'toggle' }, none: { kind: 'toggle' } },
  defaults: { used: false, none: false },
  presets: [
    { name: 'Not used today', props: {} },
    { name: 'Used today', props: { used: true } },
    { name: 'No stamps yet', props: { none: true } },
  ],
  render: (p) => (
    <StampPicker
      owned={p['none'] === true ? [] : sampleOwn('rich').items.stamps}
      used={p['used'] === true}
      busy={false}
      onStamp={none}
    />
  ),
};

const giftButton: Entry = {
  name: 'GiftButton',
  file: `${FILE}GiftButton.tsx`,
  group: GROUP,
  description:
    'A visitor’s gift, pinned like a place’s one action: the gold Gift button says what it gives (“+5 for Anna”). When the day’s gift is used it gives way to a calm line, never a disabled button.',
  controls: { state: { kind: 'select', options: ['open', 'given here', 'given today elsewhere'] } },
  defaults: { state: 'open' },
  presets: [
    { name: 'Open', props: {} },
    { name: 'Given here', props: { state: 'given here' } },
    { name: 'Given elsewhere today', props: { state: 'given today elsewhere' } },
  ],
  render: (p) => (
    <GiftButton
      today={{ gifted: str(p, 'state') === 'given here', stamped: false }}
      giftLeft={str(p, 'state') === 'open'}
      busy={false}
      owner="Anna"
      onGift={none}
    />
  ),
};

export const housingPanelEntries: readonly Entry[] = [
  buildPanel,
  workbenchPanel,
  cataloguePanel,
  spotPicker,
  skinPicker,
  mailboxPanel,
  visitList,
  guestbook,
  stampPicker,
  giftButton,
];
