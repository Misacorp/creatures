/**
 * The House place: your house (`docs/design/housing.md` 4.5), one canvas ("A place is a canvas", `docs/design/ux-patterns.md`): the house is
 * the scene and every panel a drawer over its edge (`valley/PlaceCanvas`), in the valley and in the Collection group's tab alike. A tap
 * on a room fills the stage with it (`RoomFocus`); a tap on a spot, a look, the mailbox or the workbench opens its choices in the right
 * drawer; Build, Looks, Catalogue, Visit and the books are tools that open the left one; a tap on a house of the visit list opens
 * `VisitHouse`.
 *
 * Every request goes through `useHouse` (the action runner, one idempotency key per spend); the panels are C2's and come
 * from `house-panels.tsx` with their callbacks only. The place has no Back of its own (the dock or the valley's HUD says
 * where you are).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type HousePay, type HouseView } from '@creatures/game';
import { housing } from '@creatures/game/housing-content';
import type { Creature, GameState } from '../api';
import { creatureName } from '../game';
import { dropOutcome, type DropOutcome } from '../slot-outcome';
import { Sprite } from '../sprites/Sprite';
import { glyphOrUnknown } from '../glyphs';
import { useLoaded } from '../use-loaded';
import { Alert } from '../ui/Alert';
import { DrillHead } from '../ui/DrillHead';
import { onDrillKey } from '../ui/drill-keys';
import { useWide } from '../ui/wide-layout';
import { Glyph } from '../valley/parts';
import {
  PanelBody,
  CanvasTools,
  PlaceCanvas,
  type CanvasPanel,
  type Opener,
} from '../valley/PlaceCanvas';
import { StepBody, StepHold } from '../valley/PanelStep';
import { CanvasTray, useCanvasDrop } from '../valley/Tray';
import { trayBadge, type TrayInput } from '../valley/tray-state';
import { usePlaceDrawers } from '../valley/use-place-drawers';
import { PlaceRow } from '../valley/PlacesList';
import type { CatalogueTile } from './catalogue-view';
import { TileCard } from './CataloguePanel';
import {
  BuildPanel,
  CataloguePanel,
  Guestbook,
  MailboxPanel,
  SkinPicker,
  SpotPicker,
  VisitList,
  WorkbenchPanel,
} from './house-panels';
import { useHouseApi } from './house-api-context';
import { houseRowLines } from './house-lines';
import { HouseScene, type ScrollMemory } from './HouseScene';
import { SPOT_NAMES } from './house-text';
import { PartPreview } from './PartPreview';
import type { Frame } from './PanelFrame';
import { LookRows } from './LookRows';
import { RoomFocus } from './RoomFocus';
import { SKIN_KIND_NAMES } from './SkinPicker';
import {
  currentLook,
  hasGroundChoice,
  isBed,
  skinBody,
  sleeperAt,
  sleepReason,
  type SkinKind,
} from './spot-view';
import { parseBedSeat } from './bed-seats';
import { CreatureDrawer } from '../valley/place-panels';
import { ActionButton } from '../ui/ActionButton';
import { freshFinds, hasFresh, useHouse, type OwnHouse } from './use-house';
import { VisitHouse } from './VisitHouse';

/** A drawer on a wide window is 22 rem wide (`valley/PlaceCanvas`): a room is sized to fit beside one. */
const DRAWER_PX = 352;

type View = { kind: 'home' } | { kind: 'room'; roomId: string } | { kind: 'visit'; userId: string };

/** The choice a spot or a look is offering; each remembers the button that opened it, to give the focus back to. */
type Choice =
  | { kind: 'spot'; roomId: string; spotId: string }
  | { kind: 'skin'; skin: SkinKind; roomId: string | null };
type Picker = Choice & { from: Opener | null };

/**
 * What the right drawer holds: the one thing that was clicked (a spot's or a look's choices, or a thing of the yard).
 * (The valley's `usePlaceDrawers`: `right` is this, `left` the house's collections.)
 */
type Right =
  | Picker
  | { kind: 'mailbox'; from: Opener | null }
  /** The sleeper of a bed (a tap on its seat): who it is, and the way to send it out of bed. */
  | { kind: 'sleeper'; roomId: string; spotId: string; from: Opener | null }
  | {
      kind: 'workbench';
      focus?: string;
      /** The picker this workbench was opened from (a "Make" on a spot): Back goes there. */
      backTo: Picker | null;
      from: Opener | null;
    };

/** What the panels a tool opens are called. */
type Drill = 'build' | 'workbench' | 'mailbox' | 'visits';

const DRILL_TITLES: Readonly<Record<Drill, string>> = {
  build: 'Build',
  workbench: 'Workbench',
  mailbox: 'Mailbox',
  visits: 'Visit',
};

/** A spot a piece stands in (the first found), or null when it stands nowhere. */
export function standsAt(
  house: Pick<HouseView, 'rooms'>,
  pieceId: string,
): { roomId: string; spotId: string } | null {
  for (const room of house.rooms) {
    for (const [spotId, id] of Object.entries(room.spots)) {
      if (id === pieceId) return { roomId: room.id, spotId };
    }
  }
  return null;
}

/** The name of the room each placed piece stands in, by piece id: "From the Loft" on a piece that moves. */
export function placedNames(house: Pick<HouseView, 'rooms'>): Record<string, string> {
  const names: Record<string, string> = {};
  for (const room of house.rooms) {
    const name = housing.rooms.find((k) => k.id === room.kind)?.name ?? 'another room';
    for (const id of Object.values(room.spots)) {
      if (id !== null && names[id] === undefined) names[id] = name;
    }
  }
  return names;
}

export interface HousePlaceProps {
  /** The player's creatures (a bed's housemate is chosen from them). */
  creatures: readonly Creature[];
  /** The server's clock in ms (guestbook times). */
  now: number;
  /** Runs after a payment, a craft or a collect: the game screen reloads its balances. */
  onSpent?: () => void;
  /** Draws the Journal or the Stats page for the books' left drawer. */
  book: (page: 'journal' | 'stats') => ComponentChildren;
  /** What the creature tray (the beds of a room) reads: trips, jobs and the valley's states. Absent: nobody is away or at work. */
  trayInput?: TrayInput;
  /** What a creature's tags read in its drawer (lounging, first on server): the game's state. Absent: no tags. */
  creatureState?: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  /** The shelf of the valley's keepsakes (null or absent when the player holds none). */
  keepsakes?: ComponentChildren;
  /** Dev only (the workbench): the cutaway is drawn at scale 1 whatever the size (the `overview` pick). */
  overview?: boolean;
}

const NO_TAGS: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'> = {
  loungerId: null,
  loungeXp: {},
  serverFirsts: [],
};

/** The left drawer: the house's collections and overviews, which belong to no one spot. */
type Left = {
  kind: 'build' | 'looks' | 'catalogue' | 'visits' | 'books';
  /** The part whose page is open in Build, or the book open in Books (a step of the drawer). */
  focus?: string;
  /** The catalogue tile whose card is open (a step of the catalogue, never a popover over its drawer). */
  tile?: CatalogueTile;
  from: Opener | null;
};

/** The catalogue page loads its own view when it opens (about 300 rows, never on the page itself). */
function CatalogueScreen({
  onTile,
  selectedTile,
}: {
  onTile: (tile: CatalogueTile | null) => void;
  selectedTile: string | null;
}) {
  const api = useHouseApi();
  const loaded = useLoaded(api.fetchCatalogue, []);
  return (
    <CataloguePanel
      catalogue={loaded.value}
      failed={loaded.failed}
      onRetry={loaded.reload}
      onTile={onTile}
      selectedTile={selectedTile}
    />
  );
}

export function HousePlace({
  creatures,
  now,
  onSpent,
  book: drawBook,
  keepsakes,
  trayInput,
  creatureState = NO_TAGS,
  overview = false,
}: HousePlaceProps) {
  const house = useHouse(true, onSpent);
  const wide = useWide();
  const [view, setView] = useState<View>({ kind: 'home' });
  const drawers = usePlaceDrawers<Right, Left>();
  const { left, right } = drawers;
  // A creature picked from the tray, to be put to bed with the next tap on a bed (a hand carrying one does the same by a drop).
  const [picked, setPicked] = useState<string | null>(null);
  // What the House says in its notice slot when a tap needs a word (a bed tapped with no creature picked).
  const [hint, setHint] = useState<string | null>(null);
  const dropRef = useRef<(creatureId: string, seatId: string | null) => DropOutcome<unknown>>(() =>
    dropOutcome('none', null, null, ''),
  );
  const drop = useCanvasDrop({
    busy: house.busy,
    onDrop: (creatureId, seatId) => dropRef.current(creatureId, seatId),
  });
  // The right drawer is a picker, or a thing of the yard.
  const picker = right?.kind === 'spot' || right?.kind === 'skin' ? right : null;
  const sleeperOpen = right?.kind === 'sleeper' ? right : null;
  const side = right?.kind === 'mailbox' || right?.kind === 'workbench' ? right : null;
  const tileCard = left?.kind === 'catalogue' ? (left.tile ?? null) : null;
  const setTileCard = (tile: CatalogueTile | null): void => {
    if (left?.kind !== 'catalogue') return;
    drawers.setLeft(
      tile === null
        ? { kind: 'catalogue', from: left.from }
        : { kind: 'catalogue', tile, from: left.from },
    );
  };
  const memory = useRef<ScrollMemory['current']>(null) as ScrollMemory;
  const api = useHouseApi();
  const list = useLoaded(api.fetchHouses, []);
  // What grew since the player last looked, shown once.
  const [finds, setFinds] = useState<{ id: string; n: number }[] | null>(null);
  const announced = useRef(false);
  // The part that was just built: the house shows it, with its name and a picture, until the player goes on.
  const [moment, setMoment] = useState<string | null>(null);
  const state: OwnHouse | null = house.state;
  useEffect(() => {
    if (state === null || announced.current) return;
    announced.current = true;
    if (!hasFresh(state.own)) return;
    // Only what grew since the last look; the first open says nothing (and still marks everything seen).
    const grown = freshFinds(state.own, state.house.built.length);
    if (grown.length > 0) setFinds(grown);
    house.actions.seen();
  }, [state === null]);

  if (state === null) {
    return house.failed ? (
      <Alert level="alert">
        Could not open your house.{' '}
        <button type="button" onClick={house.reload}>
          Try again
        </button>
      </Alert>
    ) : (
      <p class="muted">Opening the house...</p>
    );
  }
  const { house: view_, own } = state;

  // The part whose page is open in Build: one to build, or one that waits for another (a goal to look at). A part that has just
  // been built has no page: the list shows.
  const buildFocus = left?.kind === 'build' ? left.focus : undefined;
  const buildOpen =
    housing.parts.some((p) => p.id === buildFocus) && !view_.built.includes(buildFocus ?? '')
      ? buildFocus
      : undefined;
  const home = (): void => {
    setView({ kind: 'home' });
    // What was opened from the room (a spot's or a look's choices, a recipe asked for by one of them) goes with it; the mailbox and the
    // workbench of the yard stay.
    if (
      right !== null &&
      (picker !== null ||
        sleeperOpen !== null ||
        (side?.kind === 'workbench' && side.backTo !== null))
    ) {
      drawers.closeRight();
    }
    setPicked(null);
    setHint(null);
  };
  const back = (): void => {
    if (picker !== null || sleeperOpen !== null) {
      drawers.closeRight();
    } else if (view.kind === 'visit') {
      list.reload();
      // The visit list (the left drawer) is still open under the visit: Back shows it again.
      setView({ kind: 'home' });
    } else home();
  };
  const make = (itemId: string): void => {
    // The recipe opens in the same drawer, a step whose Back returns to the spot or the look that asked for it.
    drawers.openRight({
      kind: 'workbench',
      focus: itemId,
      backTo: picker,
      from: picker?.from ?? null,
    });
  };

  const pay = (partId: string, offer: HousePay): void => {
    void house.actions.build(partId, offer).then((done) => {
      if (done === false || !done.built) return;
      // The part is built: leave its page, go back to the house and show the new rooms.
      drawers.closeRight();
      drawers.closeLeft();
      setView({ kind: 'home' });
      setMoment(partId);
    });
  };
  const mailLabel =
    own.mailbox.gifts === 0
      ? 'Mailbox'
      : `Mailbox, ${String(own.mailbox.gifts)} ${own.mailbox.gifts === 1 ? 'gift' : 'gifts'} waiting`;

  // The panel of a drill-in page.
  const drillBody = (drill: Drill, focus: string | undefined, frame?: Frame): ComponentChildren => {
    switch (drill) {
      case 'build':
        return (
          <BuildPanel
            house={view_}
            own={own}
            busy={house.busy}
            error={house.error}
            onPay={pay}
            open={buildOpen ?? null}
            frame={frame}
            onOpen={(partId) => {
              if (left?.kind !== 'build') return;
              drawers.setLeft(
                partId === null
                  ? { kind: 'build', from: left.from }
                  : { kind: 'build', focus: partId, from: left.from },
              );
            }}
            renderPreview={(partId, size) => (
              <PartPreview house={view_} partId={partId} size={size} />
            )}
          />
        );
      case 'workbench':
        return (
          <WorkbenchPanel
            own={own}
            busy={house.busy}
            error={house.error}
            {...(focus === undefined ? {} : { focus })}
            frame={frame}
            onCraft={(id) => {
              void house.actions.craft(id);
            }}
          />
        );
      case 'mailbox':
        return (
          <MailboxPanel
            mailbox={own.mailbox}
            busy={house.busy}
            frame={frame}
            onCollect={() => house.actions.collect()}
          />
        );
      case 'visits':
        return (
          <VisitList
            list={list.value}
            failed={list.failed}
            onRetry={list.reload}
            onOpen={(userId) => {
              setView({ kind: 'visit', userId });
            }}
          />
        );
    }
  };

  // The picker of a spot or a skin.
  const pickerBody = (
    p: Picker,
  ): { title: string; hidden: boolean; body: ComponentChildren } | null => {
    if (p.kind === 'spot') {
      const room = view_.rooms.find((r) => r.id === p.roomId);
      if (room === undefined) return null;
      const spot = housing.rooms
        .find((k) => k.id === room.kind)
        ?.spots.find((s) => s.id === p.spotId);
      return {
        // The spot's name is spoken, not shown: the tiles under it say what goes there.
        title: spot === undefined ? 'Spot' : SPOT_NAMES[spot.type],
        hidden: true,
        body: (
          <SpotPicker
            room={room}
            spotId={p.spotId}
            own={own}
            placedIn={placedNames(view_)}
            busy={house.busy}
            onPlace={(pieceId) => {
              // A piece with no free copy is taken from the spot it stands in, then placed here: one action.
              const from =
                pieceId === null || (own.free[pieceId] ?? 0) > 0 ? null : standsAt(view_, pieceId);
              const done =
                pieceId !== null && from !== null
                  ? house.actions.move(from, { roomId: p.roomId, spotId: p.spotId }, pieceId)
                  : house.actions.place(p.roomId, p.spotId, pieceId);
              void done.then((ok) => {
                if (ok) drawers.closeRight();
              });
            }}
            onMake={make}
          />
        ),
      };
    }
    const room = p.roomId === null ? undefined : view_.rooms.find((r) => r.id === p.roomId);
    const current = currentLook(view_, room, p.skin);
    if (current === undefined) return null;
    return {
      title: SKIN_KIND_NAMES[p.skin],
      hidden: false,
      body: (
        <SkinPicker
          kind={p.skin}
          current={current}
          room={room === undefined ? null : { kind: room.kind, built: view_.built }}
          own={own}
          busy={house.busy}
          onPick={(value) => {
            const body = skinBody(p.skin, p.roomId, value);
            if (body === null) return;
            void house.actions.skin(body).then((ok) => {
              if (ok) drawers.closeRight();
            });
          }}
          onMake={make}
        />
      ),
    };
  };

  // --- The beds of the room on screen: seats a creature is put to bed in (the valley's seats, `valley/PlaceCanvas` `SeatTarget`) ---

  const bedRoomId = view.kind === 'room' ? view.roomId : null;
  const bedRoom = bedRoomId === null ? undefined : view_.rooms.find((r) => r.id === bedRoomId);
  const hasBeds = bedRoom !== undefined && Object.values(bedRoom.spots).some(isBed);
  const putToBed = (roomId: string, spotId: string, creatureId: string): Promise<boolean> =>
    house.actions.housemate(roomId, spotId, creatureId);
  dropRef.current = (creatureId, seatId) => {
    if (seatId === null) return dropOutcome('none', null, null, 'Cancelled.');
    const bed = parseBedSeat(seatId);
    const creature = creatures.find((c) => c.id === creatureId);
    if (bed === null || creature === undefined || bed.roomId !== bedRoomId) {
      return dropOutcome('none', null, null, '');
    }
    const why = sleepReason(creature, view_.housemates, bed.roomId, bed.spotId);
    if (why !== null) {
      if (why !== 'Sleeping here') setHint(`${creatureName(creature)} cannot sleep there: ${why}.`);
      return dropOutcome('none', null, null, '');
    }
    setHint(null);
    setPicked(null);
    void putToBed(bed.roomId, bed.spotId, creatureId);
    return dropOutcome('valid', null, null, '');
  };
  // A tap on a bed: with a creature picked it goes to bed there (the one asleep there, if any, is swapped out); with none, a sleeper's
  // drawer opens, and an empty bed says how a creature gets in.
  const onSeat = (spotId: string, opener: Opener): void => {
    if (bedRoomId === null) return;
    const creature = picked === null ? undefined : creatures.find((c) => c.id === picked);
    if (creature !== undefined) {
      const why = sleepReason(creature, view_.housemates, bedRoomId, spotId);
      if (why === 'Sleeping here') {
        setPicked(null);
        return;
      }
      if (why !== null) {
        setHint(`${creatureName(creature)} cannot sleep there: ${why}.`);
        return;
      }
      setHint(null);
      void putToBed(bedRoomId, spotId, creature.id).then((ok) => {
        if (ok) setPicked(null);
      });
      return;
    }
    if (sleeperAt(view_.housemates, bedRoomId, spotId) !== undefined) {
      setHint(null);
      drawers.openRight({ kind: 'sleeper', roomId: bedRoomId, spotId, from: opener });
      return;
    }
    setHint('Pick a creature below, then tap the bed. Or hold one and drop it on the bed.');
  };
  const inputOf: TrayInput = trayInput ?? { trips: [], jobs: null, now };
  const roomName = (roomId: string): string =>
    housing.rooms.find((k) => k.id === view_.rooms.find((r) => r.id === roomId)?.kind)?.name ??
    'a room';
  // The tray's own marks on the creatures that matter here: the one in hand, and the ones asleep (with where).
  const trayMarks = (c: Creature) => {
    const badge = trayBadge(c, inputOf).label;
    if (c.id === picked) {
      return {
        state: 'picked',
        label: `${badge} In hand. Tap a bed to put it to bed, or tap it again to put it down.`,
        mark: (
          <span class="vy-mark vy-mark-say">
            <Sprite sprite={glyphOrUnknown('hand')} scale={2} />
          </span>
        ),
      };
    }
    const mate = view_.housemates.find((h) => h.creature.id === c.id);
    if (mate !== undefined) {
      return {
        state: 'resting',
        label: `${badge} Asleep in the ${roomName(mate.roomId)}. Tap to pick it.`,
        mark: (
          <span class="vy-mark">
            <span class="vy-zz pix" aria-hidden="true">
              z
            </span>
          </span>
        ),
      };
    }
    return { state: 'free', label: `${badge} Tap to pick it.` };
  };
  const pickedCreature = picked === null ? undefined : creatures.find((c) => c.id === picked);

  if (view.kind === 'visit') {
    const entry = list.value?.houses.find((h) => h.userId === view.userId);
    return (
      <VisitHouse
        userId={view.userId}
        name={entry?.name ?? 'A friend'}
        today={entry?.today ?? { gifted: false, stamped: false }}
        giftLeft={list.value?.me.giftLeft ?? true}
        ownedStamps={own.items.stamps}
        now={now}
        onBack={back}
        onToday={() => {
          list.reload();
        }}
      />
    );
  }

  // The room on screen: the focused one.
  const roomId = view.kind === 'room' ? view.roomId : null;
  const pickerPage = picker === null ? null : pickerBody(picker);

  // The rooms of the part that was just built.
  const builtRooms =
    moment === null
      ? []
      : (housing.parts.find((p) => p.id === moment)?.rooms ?? []).map((r) => `${moment}:${r.key}`);

  const roomTitle =
    roomId === null
      ? ''
      : (housing.rooms.find((k) => k.id === view_.rooms.find((r) => r.id === roomId)?.kind)?.name ??
        'Room');

  // The valley's House with housing on: the house is the scene, every panel a drawer over its edge (`valley/PlaceCanvas`).
  const lines = houseRowLines(view_, own, list.value === null ? null : list.value.houses.length);
  // The thing being edited counts as the thing tapped (`PlaceCanvas` pans the least that keeps it clear of the drawers): a look of the
  // house opens from a row in the left drawer, so its opener is the house's Hearth in the scene, which the roof, the walls and the
  // frame stand over; a keyboard user closing the picker then lands there.
  const editedPart = (): Opener | null => {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function')
      return null;
    const core = view_.rooms.find((r) => r.kind === 'hearth') ?? view_.rooms[0];
    // In a room the room's picture is the thing edited (it stands in the clear); in the cutaway the Hearth.
    const el = inRoomNow
      ? document.querySelector<HTMLElement>('.house-focus .house-stage')
      : core === undefined
        ? null
        : document.querySelector<HTMLElement>(
            `.house-scene button.house-room[data-room="${core.id}"]`,
          );
    return el === null ? null : { el, byKeyboard: false };
  };
  const askPicker = (p: Choice, opener: Opener | null): void => {
    drawers.openRight({ ...p, from: opener });
  };
  const openSide = (kind: 'mailbox' | 'workbench', opener: Opener): void => {
    setMoment(null);
    drawers.openRight(
      kind === 'mailbox'
        ? { kind: 'mailbox', from: opener }
        : { kind: 'workbench', backTo: null, from: opener },
    );
  };
  const openLeft = (kind: Left['kind'], opener: Opener): void => {
    setMoment(null);
    // What grew is shown once, as the pip on the Catalogue; opening it is looking.
    if (kind === 'catalogue') setFinds(null);
    if (kind === 'visits') list.reload();
    drawers.openLeft({ kind, from: opener });
  };

  const inRoomNow = view.kind === 'room' && roomId !== null;
  // The left drawer: the house's collections and overviews, which belong to no one spot.
  let leftPanel: CanvasPanel | null = null;
  if (left !== null) {
    const base = { returnFocusTo: left.from, onClose: drawers.closeLeft };
    if (left.kind === 'build') {
      const part = buildOpen === undefined ? null : housing.parts.find((p) => p.id === buildOpen);
      // The list is a plain drawer body; a part is a step whose footer holds "Pay in" (the panel hands it to its frame).
      leftPanel = {
        ...base,
        title: DRILL_TITLES.build,
        ...(part === null || part === undefined
          ? { children: drillBody('build', left.focus) }
          : {
              wizard: true,
              backLabel: 'to the parts',
              children: drillBody('build', left.focus, (body, footer) => (
                <StepBody
                  title={part.name}
                  backLabel="to the parts"
                  onBack={() => {
                    drawers.setLeft({ kind: 'build', from: left.from });
                  }}
                  footer={footer}
                  focusBack
                >
                  {body}
                </StepBody>
              )),
            }),
      };
    } else if (left.kind === 'catalogue') {
      const list = (
        <PanelBody>
          <CatalogueScreen onTile={setTileCard} selectedTile={tileCard?.id ?? null} />
        </PanelBody>
      );
      const card =
        tileCard === null ? null : (
          <StepBody
            title={tileCard.name}
            backLabel="to the catalogue"
            onBack={() => {
              setTileCard(null);
            }}
            focusBack
          >
            <TileCard tile={tileCard} />
          </StepBody>
        );
      // A phone shows one page: the card takes the list's place. A wide window keeps the list and draws the card in the other drawer.
      leftPanel = {
        ...base,
        title: 'Catalogue',
        ...(wide || card === null
          ? { children: list }
          : {
              wizard: true,
              backLabel: 'to the catalogue',
              children: <StepHold list={list} step={card} />,
            }),
      };
    } else if (left.kind === 'looks') {
      // The looks sit behind one tool: the layers of the house (or of the room), each opening its choices in the right drawer.
      leftPanel = {
        ...base,
        title: 'Looks',
        children: (
          <PanelBody>
            <LookRows
              label={inRoomNow ? 'Looks of the room' : 'Looks of the house'}
              layers={
                inRoomNow && roomId !== null
                  ? (() => {
                      const room = view_.rooms.find((r) => r.id === roomId);
                      if (room === undefined) return [];
                      const outdoor =
                        housing.rooms.find((k) => k.id === room.kind)?.outdoor ?? false;
                      if (outdoor) {
                        return hasGroundChoice(room.kind)
                          ? [{ kind: 'ground' as const, id: room.floor }]
                          : [];
                      }
                      return (['wall', 'floor', 'trim', 'ceiling'] as const).map((kind) => ({
                        kind,
                        id: room[kind],
                      }));
                    })()
                  : (['roof', 'walls', 'frame'] as const).map((kind) => ({
                      kind,
                      id: view_.exterior[kind],
                    }))
              }
              onOpen={(kind, opener) => {
                askPicker(
                  { kind: 'skin', skin: kind, roomId: inRoomNow ? roomId : null },
                  editedPart() ?? opener,
                );
              }}
            />
          </PanelBody>
        ),
      };
    } else if (left.kind === 'visits') {
      leftPanel = {
        ...base,
        title: DRILL_TITLES[left.kind],
        children: <PanelBody>{drillBody(left.kind, undefined)}</PanelBody>,
      };
    } else {
      // The books (Journal, Stats, Keepsakes) behind one tool: a list of rows, each a step of the drawer with Back to the list.
      const page = left.focus as 'journal' | 'stats' | 'keepsakes' | 'guestbook' | undefined;
      const books = [
        {
          id: 'journal' as const,
          name: 'Journal',
          glyph: 'journal',
          line: 'your finds and firsts',
        },
        { id: 'stats' as const, name: 'Stats', glyph: 'stats', line: 'your numbers' },
        { id: 'guestbook' as const, name: 'Guestbook', glyph: 'paw', line: 'who visited' },
        ...(keepsakes === undefined || keepsakes === null
          ? []
          : [{ id: 'keepsakes' as const, name: 'Keepsakes', glyph: 'gift', line: 'thanks kept' }]),
      ];
      const book = books.find((x) => x.id === page);
      leftPanel =
        book === undefined || page === undefined
          ? {
              ...base,
              title: 'Books',
              children: (
                <PanelBody>
                  <div class="dr-stack">
                    {books.map((x) => (
                      <PlaceRow
                        key={x.id}
                        glyph={x.glyph}
                        name={x.name}
                        line={x.line}
                        onClick={() => {
                          drawers.setLeft({ kind: 'books', focus: x.id, from: left.from });
                        }}
                      />
                    ))}
                  </div>
                </PanelBody>
              ),
            }
          : {
              ...base,
              title: 'Books',
              wizard: true,
              backLabel: 'to the books',
              children: (
                <StepBody
                  title={book.name}
                  backLabel="to the books"
                  onBack={() => {
                    drawers.setLeft({ kind: 'books', from: left.from });
                  }}
                  focusBack
                >
                  {page === 'keepsakes' ? (
                    keepsakes
                  ) : page === 'guestbook' ? (
                    view_.guestbook.length === 0 ? (
                      <p class="muted">Nobody has signed the guestbook yet.</p>
                    ) : (
                      <Guestbook entries={view_.guestbook} now={now} />
                    )
                  ) : (
                    drawBook(page)
                  )}
                </StepBody>
              ),
            };
    }
  }

  // The right drawer: the one thing that was clicked (a spot or a look, the mailbox, the workbench).
  let rightPanel: CanvasPanel | null = null;
  if (side !== null) {
    const closeSide = drawers.closeRight;
    if (side.kind === 'mailbox') {
      rightPanel = {
        title: 'Mailbox',
        returnFocusTo: side.from,
        onClose: closeSide,
        children: drillBody('mailbox', undefined),
      };
    } else {
      const backTo = side.backTo;
      rightPanel = {
        title: 'Workbench',
        returnFocusTo: side.from,
        onClose: closeSide,
        ...(backTo === null
          ? { children: drillBody('workbench', side.focus) }
          : {
              wizard: true,
              backLabel: 'to the choices',
              keepBack: true,
              children: drillBody('workbench', side.focus, (body, footer) => (
                <StepBody
                  title="Workbench"
                  backLabel="to the choices"
                  onBack={() => {
                    drawers.openRight(backTo);
                  }}
                  footer={footer}
                  focusBack
                >
                  {body}
                </StepBody>
              )),
            }),
      };
    }
  } else if (sleeperOpen !== null) {
    // The sleeper as the player's own creature (the valley's creature drawer: its summary, with its one action pinned under it).
    const sleeper = creatures.find(
      (c) =>
        c.id === sleeperAt(view_.housemates, sleeperOpen.roomId, sleeperOpen.spotId)?.creature.id,
    );
    if (sleeper !== undefined) {
      rightPanel = {
        title: creatureName(sleeper),
        returnFocusTo: sleeperOpen.from,
        backLabel: 'to the room',
        onClose: drawers.closeRight,
        children: (
          <CreatureDrawer
            key={sleeper.id}
            creature={sleeper}
            state={creatureState}
            doing={`Asleep in the ${roomName(sleeperOpen.roomId)}`}
            // Not gold: sending someone out of bed is not the step's positive action (one gold action per step).
            footer={
              <ActionButton
                label="Send home"
                quiet
                wide
                disabled={house.busy}
                onClick={() => {
                  void house.actions
                    .housemate(sleeperOpen.roomId, sleeperOpen.spotId, null)
                    .then((ok) => {
                      if (ok) drawers.closeRight();
                    });
                }}
              />
            }
          />
        ),
      };
    }
  } else if (wide && left?.kind === 'catalogue' && tileCard !== null && pickerPage === null) {
    // The tile's card in the other drawer, the list staying on the left.
    rightPanel = {
      title: tileCard.name,
      onClose: () => {
        setTileCard(null);
      },
      children: (
        <PanelBody>
          <TileCard tile={tileCard} />
        </PanelBody>
      ),
    };
  } else if (pickerPage !== null) {
    rightPanel = {
      title: pickerPage.title,
      returnFocusTo: picker?.from ?? null,
      onClose: drawers.closeRight,
      // A spot's or a look's choices lead to steps of their own (the recipe of a blueprint) that draw their own Back: the page's head is
      // then the drawer's (the title and the X), so a phone shows one head per step, as the valley's drawers do.
      wizard: true,
      backLabel: picker?.kind === 'spot' ? 'to the room' : 'to the looks',
      children: pickerPage.body,
    };
  }

  // The tools: what the house offers, a few, along one corner. A room offers only its Looks. Mailbox and Workbench are things of the
  // yard that may be off screen on a phone, so they are tools too (the mailbox with a count while gifts wait).
  const tools: {
    id: string;
    name: string;
    glyph: string;
    line: string;
    open: (opener: Opener) => void;
    expanded: boolean;
    count?: number;
  }[] = [
    {
      id: 'build',
      name: 'Build',
      glyph: 'home',
      line: lines.build,
      open: (o) => {
        openLeft('build', o);
      },
      expanded: left?.kind === 'build',
    },
    {
      id: 'workbench',
      // A short name: the plates of three tools stand side by side on a phone, and "Workbench" is wider than its column.
      name: 'Bench',
      glyph: 'anvil',
      line: 'the workbench: make pieces',
      open: (o) => {
        openSide('workbench', o);
      },
      expanded: side?.kind === 'workbench',
    },
    {
      id: 'looks',
      name: 'Looks',
      glyph: 'stamp',
      line: 'the roof, walls and frame',
      open: (o) => {
        openLeft('looks', o);
      },
      expanded: left?.kind === 'looks',
    },
    {
      id: 'catalogue',
      name: 'Catalogue',
      glyph: 'gem',
      line: lines.catalogue,
      open: (o) => {
        openLeft('catalogue', o);
      },
      expanded: left?.kind === 'catalogue',
      ...(finds !== null ? { count: finds.reduce((n, f) => n + f.n, 0) } : {}),
    },
    {
      id: 'visits',
      name: 'Visit',
      glyph: 'door',
      line: lines.visits,
      open: (o) => {
        openLeft('visits', o);
      },
      expanded: left?.kind === 'visits',
    },
    // The mailbox is a tool only while gifts wait (with their count): otherwise it is just the mailbox in the yard.
    ...(own.mailbox.gifts > 0
      ? [
          {
            id: 'mailbox',
            name: 'Mailbox',
            glyph: 'mail',
            line: mailLabel,
            open: (o: Opener) => {
              openSide('mailbox', o);
            },
            expanded: side?.kind === 'mailbox',
            count: own.mailbox.gifts,
          },
        ]
      : []),
    {
      id: 'books',
      name: 'Books',
      glyph: 'journal',
      line: 'journal, stats and keepsakes',
      open: (o) => {
        openLeft('books', o);
      },
      expanded: left?.kind === 'books',
    },
  ];
  // Build and Workbench show a refusal themselves, next to what was tapped: one alert, not two.
  const showError = house.error !== null && left?.kind !== 'build' && side?.kind !== 'workbench';
  const inRoom = view.kind === 'room' && roomId !== null;
  // In the flow under the scene, never over it (a room's head must stay readable). What a part just built or what grew is for the
  // cutaway only.
  const showMoment = moment !== null && !inRoom;
  // The server's refusal is the shared `error` slot and the built-part note the shared `notice` slot of `PlaceCanvas`.
  const noticeText = showMoment
    ? `The ${housing.parts.find((p) => p.id === moment)?.name ?? 'part'} is built`
    : hint;
  // The tools are the shared `CanvasTools`: a column on a wide window, a grid of three on a phone; a room has its Looks alone.
  const shown = inRoom ? tools.filter((t) => t.id === 'looks') : tools;
  const toolsOverlay = (
    <CanvasTools
      label="The house"
      at={inRoom ? 'end' : 'start'}
      layout={wide ? 'column' : 'grid'}
      columns={3}
      tools={shown.map((t) => ({
        id: t.id,
        name: `${t.name}, ${t.line}`,
        picture: <Glyph id={t.glyph} scale={2} />,
        label: t.name,
        expanded: t.expanded,
        ...(t.count === undefined ? {} : { count: t.count }),
        onOpen: t.open,
      }))}
    />
  );
  // Escape closes the top panel first (a spot tapped with a mouse keeps its focus in the stage, whose keys this is), the room last.
  const escape = (): void => {
    if (rightPanel !== null) rightPanel.onClose();
    else if (leftPanel !== null) leftPanel.onClose();
    else if (picked !== null) setPicked(null);
    else home();
  };
  const stage = (
    <div class="hc-stage" {...(inRoom ? { onKeyDown: onDrillKey(escape) } : {})}>
      {inRoom ? (
        <>
          <DrillHead title={roomTitle} backLabel="to your house" onBack={home} scroll focus />
          <RoomFocus
            house={view_}
            roomId={roomId}
            mode="own"
            reserve={wide ? DRAWER_PX : 0}
            reserveLeft={wide && leftPanel !== null ? DRAWER_PX : 0}
            selectedSpot={picker?.kind === 'spot' ? picker.spotId : null}
            seats={{
              over: drop.over,
              busy: house.busy,
              open: sleeperOpen === null ? null : sleeperOpen.spotId,
              onSeat,
            }}
            onSpot={(spotId, opener) => {
              askPicker({ kind: 'spot', roomId, spotId }, opener);
            }}
          />
        </>
      ) : (
        <>
          <HouseScene
            house={view_}
            mode="own"
            {...(overview ? { overview: true } : {})}
            mailboxLabel={mailLabel}
            mailWaiting={own.mailbox.gifts > 0}
            memory={memory}
            focusRoom={builtRooms[0] ?? null}
            reveal={builtRooms}
            onRoom={(id) => {
              setMoment(null);
              setView({ kind: 'room', roomId: id });
            }}
            onFixture={(kind, opener) => {
              openSide(kind === 'mailbox' ? 'mailbox' : 'workbench', opener);
            }}
          />
        </>
      )}
    </div>
  );
  return (
    <div class="house-place pc-host" role="region" aria-label="Your house" {...drop.host}>
      <PlaceCanvas
        label="Your house"
        scene={stage}
        overlay={toolsOverlay}
        left={leftPanel}
        right={rightPanel}
        below={
          inRoom && hasBeds ? (
            <CanvasTray
              creatures={creatures}
              input={inputOf}
              label="Creatures to put to bed"
              filterBusy
              drag={drop.drag}
              marks={trayMarks}
              live={
                pickedCreature === undefined
                  ? undefined
                  : `${creatureName(pickedCreature)} is in hand. Tap a bed to put it to bed.`
              }
              onPick={(id) => {
                setHint(null);
                setPicked(picked === id ? null : id);
              }}
            />
          ) : undefined
        }
        error={showError ? house.error : null}
        onDismissError={house.clearError}
        notice={noticeText}
        onDismissNotice={() => {
          setMoment(null);
          setHint(null);
        }}
      />
    </div>
  );
}
