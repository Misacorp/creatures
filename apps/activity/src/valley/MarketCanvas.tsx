/**
 * The Market as a canvas (the rule is "A place is a canvas" in `ux-patterns.md`): the shard stall in its meadow fills the view and
 * everything is done by clicking something in it. Nothing scrolls. The place opens straight on this scene (no page under it); the
 * HUD's back leaves for the valley.
 *
 * What the Market is for is trading shards, so the scene is the stall and the broker. The stall (plate "Exchange") opens the shard
 * exchange in the right drawer; the broker stands in front of it (a tap opens the broker: what it does, its rates, who trades and what
 * it trades toward) or, with nobody posted, its seat is a ground marker that opens the creature list. Before the Market is built there
 * is no stall to use: the whole place is a building site, the stall's frame rising in scaffolding as the project fills, and the
 * builders' corner (`BuildersCorner`, the one every place draws) beside it. The table opens the project board (left drawer); the helper's
 * seat beside it picks who helps build (right drawer). Once the stall is built the corner goes with the last level (it stays while a
 * project is still open and while a helper is posted, so that helper is never out of sight: `cornerState`).
 *
 * What a click opens follows the side rule (`PlaceCanvas`): the right drawer is for the one thing that was clicked (the stall, the
 * broker, the helper's seat, a tray creature's card), the left for the collection that belongs to no one spot (the project board). A
 * phone shows the open panel as its own page. The scene keeps one size and place for the whole visit; drawers lie over its edges.
 */
import { useMemo } from 'preact/hooks';
import type { Creature, GameState, ValleyVisit } from '../api';
import { creatureName } from '../game';
import { dropOutcome } from '../slot-outcome';
import { sayText } from '../resource-count';
import { CanvasTray, useCanvasDrop } from './Tray';
import type { TrayInput } from './tray-state';
import type { CommonsActions, CommonsStart } from './CommonsBoard';
import { Exchange } from './Exchange';
import { BrokerPanel, type BrokerStep, type MarketActions } from './MarketPanels';
import { BuildersCorner, cornerWords } from './BuildersCorner';
import {
  CanvasTarget,
  PlaceCanvas,
  SeatTarget,
  type CanvasPanel,
  type Opener,
} from './PlaceCanvas';
import { HelperPanel, projectBoardPanel } from './place-panels';
import { NO_TAG_STATE } from './CreatureSummary';
import { SceneFrame, type SceneGeometry } from './SceneFrame';
import { StandingCreature } from './StandingCreature';
import { At } from './parts';
import { communalDrop, cornerState, helperDrop } from './builders-corner';
import { commonsOf, placeOf } from './commons-view';
import { BROKER_AT, STALL_BOX, STALL_PLATE_AT, marketFit, marketSceneDraw } from './market-canvas';
import { placeLayout, placeScale } from './place-layout';
import { brokerLine, brokerOf, marketState } from './market-view';
import { CREATURE_PX } from './place-cast';
import { SCAFFOLD_STEPS, scaffoldSteps } from './scaffold';
import { trayCardPanel } from './tray-card';
import { usePlaceDrawers } from './use-place-drawers';
import { depthOf } from './valley-logic';

export type { MarketActions } from './MarketPanels';

/** What the canvas can open at the start (the workbench and the tests show each). */
export interface MarketStart {
  /** The broker's list of creatures. */
  picker?: boolean;
  /** The broker's choices of what to trade toward. */
  toward?: boolean;
  /** The broker's first step (its rates and next step). */
  detail?: boolean;
  /** The exchange starts open, on this element when given (a smith's wait leads here). */
  exchange?: boolean | string;
  /** The project board's step to open (the commons), the board in the left drawer. */
  commons?: CommonsStart;
}

/** The right drawer: the one thing that was clicked. */
type Right =
  | { kind: 'stall'; from: Opener | null }
  | { kind: 'broker'; from: Opener | null; step: BrokerStep }
  | { kind: 'helper'; from: Opener | null }
  | { kind: 'creature'; id: string; from: Opener | null };

/** The left drawer: the project board. */
interface Left {
  from: Opener | null;
}

export function MarketCanvas({
  visit,
  creatures,
  acorns = 0,
  busy = false,
  error = null,
  actions,
  commons,
  trayInput,
  onOpenPaddock,
  tagState = NO_TAG_STATE,
  start = {},
}: {
  visit: ValleyVisit;
  creatures: readonly Creature[];
  /** The player's Acorns (the `bait` balance). */
  acorns?: number;
  busy?: boolean;
  /** The server's last error: under the scene while no drawer is open; the exchange shows it itself inside its drawer. */
  error?: string | null;
  actions: MarketActions;
  /** The Market's project board while it is built (and its helper seat); absent leaves the stall with no project. */
  commons?: CommonsActions | undefined;
  /** The creature tray under the scene (a hand carries a creature from it onto the broker or the helper spot). */
  trayInput: TrayInput;
  /** The button under a tapped tray creature's card: on to the Paddock. */
  onOpenPaddock: () => void;
  /** What the tags on a tray creature's card read (lounging, first on server). */
  tagState?: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  start?: MarketStart;
}) {
  const state = marketState(visit);
  const built = state === 'built';
  const seat = brokerOf(visit);
  // The shard an anvil waits for: the exchange starts on it (the one-tap fix).
  const wanted =
    visit.anvils.find((anvil) => anvil.tinkering?.reason === 'shard')?.tinkering?.shardElement ??
    null;
  const drawers = usePlaceDrawers<Right, Left>(() => ({
    right: ((): Right | null => {
      if (start.exchange !== undefined && start.exchange !== false && built) {
        return { kind: 'stall', from: null };
      }
      if (built && seat !== null) {
        if (start.picker === true) return { kind: 'broker', from: null, step: 'who' };
        if (start.toward === true) return { kind: 'broker', from: null, step: 'toward' };
        if (start.detail === true) return { kind: 'broker', from: null, step: 'broker' };
      }
      return null;
    })(),
    left: start.commons?.view !== undefined ? { from: null } : null,
  }));
  const { right, left } = drawers;

  const place = placeOf(commonsOf(visit), 'market');
  const words = cornerWords('market');
  const stand = cornerState(visit, 'market', commons, creatures);
  // The scaffolding rises on the stall as the project fills (V-COM-6); while the server builds it (its days run) the frame stands whole.
  const steps =
    !built && place?.state === 'building'
      ? Math.min(SCAFFOLD_STEPS - 1, scaffoldSteps(1))
      : stand.steps;
  const { helper, post, pile } = stand;
  const corner = pile !== null;
  const draw = useMemo(
    () => marketSceneDraw(steps, pile, built),
    // The pile is a new object each time; what it says is its material and size.
    [steps, pile?.material, pile?.size, built],
  );
  const broker = creatures.find((c) => c.id === seat?.creatureId);

  const hand = useCanvasDrop({
    busy,
    onDrop: (creatureId, seatId) => {
      if (seatId === null) return dropOutcome('none', null, null, 'Cancelled.');
      if (seatId === communalDrop('market')) {
        return helperDrop('market', creatureId, post, commons)
          ? dropOutcome('valid', null, null, '')
          : dropOutcome('none', null, null, '');
      }
      if (built && seat !== null && seatId === seat.id && seat.creatureId !== creatureId) {
        void actions.post({ seatId, creatureId });
        return dropOutcome('valid', null, null, '');
      }
      return dropOutcome('none', null, null, '');
    },
  });

  // --- The drawers' panels ---

  let rightPanel: CanvasPanel | null = null;
  if (right?.kind === 'stall' && built) {
    rightPanel = {
      title: 'The shard stall',
      closeOnly: true,
      returnFocusTo: right.from,
      backLabel: words.back,
      onClose: drawers.closeRight,
      children: (
        <Exchange
          visit={visit}
          busy={busy}
          error={error}
          initial={typeof start.exchange === 'string' ? start.exchange : wanted}
          onClose={drawers.closeRight}
          onTrade={(request) => {
            void actions.exchange(request).then((ok) => {
              if (ok) drawers.closeRight();
            });
          }}
        />
      ),
    };
  } else if (right?.kind === 'broker' && seat !== null) {
    rightPanel = {
      title: 'The broker',
      closeOnly: true,
      returnFocusTo: right.from,
      backLabel: words.back,
      onClose: drawers.closeRight,
      children: (
        <BrokerPanel
          key={seat.creatureId ?? 'free'}
          visit={visit}
          creatures={creatures}
          seat={seat}
          busy={busy}
          actions={actions}
          initial={right.step}
          onClose={drawers.closeRight}
        />
      ),
    };
  } else if (right?.kind === 'helper' && post !== undefined) {
    rightPanel = {
      title: words.drawer,
      closeOnly: true,
      returnFocusTo: right.from,
      backLabel: words.back,
      onClose: drawers.closeRight,
      children: (
        <HelperPanel
          visit={visit}
          creatures={creatures}
          helper={post}
          onClose={drawers.closeRight}
          place="market"
          title={words.who}
          backLabel={words.back}
        />
      ),
    };
  } else if (right?.kind === 'creature') {
    const tapped = creatures.find((c) => c.id === right.id);
    if (tapped !== undefined) {
      rightPanel = trayCardPanel({
        creature: tapped,
        input: trayInput,
        tagState,
        from: right.from,
        backLabel: words.back,
        onPaddock: onOpenPaddock,
        onClose: drawers.closeRight,
      });
    }
  }

  const leftPanel: CanvasPanel | null =
    left !== null && commons !== undefined
      ? projectBoardPanel('market', {
          visit,
          creatures,
          acorns,
          busy,
          commons,
          start: start.commons,
          from: left.from,
          onClose: drawers.closeLeft,
        })
      : null;

  // --- The scene ---

  const scene = (
    <SceneFrame
      key="market"
      id="market"
      label="Market"
      draw={draw}
      onLeave={drawers.closeTop}
      scaleFor={(width, height) => placeScale(width, height, marketFit(corner))}
    >
      {(g) => {
        const lay = placeLayout(g, marketFit(corner));
        return (
          <MarketInside
            g={g}
            built={built}
            stall={{ x: lay.box.x, y: lay.box.y }}
            broker={broker}
            seat={seat}
            helper={helper}
            corner={lay.corner}
            open={{
              board: left !== null,
              stall: right?.kind === 'stall',
              broker: right?.kind === 'broker',
              helper: right?.kind === 'helper',
            }}
            busy={busy}
            overSeat={hand.over}
            onStall={(opener) => {
              drawers.openRight({ kind: 'stall', from: opener });
            }}
            onBroker={(opener) => {
              drawers.openRight({ kind: 'broker', from: opener, step: 'broker' });
            }}
            onHelper={(opener) => {
              drawers.openRight({ kind: 'helper', from: opener });
            }}
            onBoard={(opener) => {
              drawers.openLeft({ from: opener });
            }}
          />
        );
      }}
    </SceneFrame>
  );

  return (
    <div class="pc-host" {...hand.host}>
      <PlaceCanvas
        label="Market"
        scene={scene}
        left={leftPanel}
        right={rightPanel}
        error={right === null && left === null ? error : null}
        below={
          <CanvasTray
            creatures={creatures}
            input={trayInput}
            label="Creatures to post"
            drag={hand.drag}
            filterBusy
            live={broker !== undefined && seat !== null ? sayText(brokerLine(seat)) : undefined}
            onPick={(id) => {
              drawers.openRight({ kind: 'creature', id, from: null });
            }}
          />
        }
      />
    </div>
  );
}

/** What stands in the scene over its canvas: the stall, the broker, the corner, each real button a `CanvasTarget`. */
function MarketInside({
  g,
  built,
  stall,
  broker,
  seat,
  helper,
  corner,
  open,
  busy,
  overSeat,
  onStall,
  onBroker,
  onHelper,
  onBoard,
}: {
  g: SceneGeometry;
  /** The stall is built (its exchange and its broker's seat are there). */
  built: boolean;
  /** The stall's art top-left in scene pixels. */
  stall: { x: number; y: number };
  broker: Creature | undefined;
  /** The broker's seat once the Market is built (null before). */
  seat: ReturnType<typeof brokerOf>;
  helper: Creature | undefined;
  /** The builders' corner's top-left (scene pixels), or null when the Market has no project being built. */
  corner: { x: number; y: number } | null;
  open: { board: boolean; stall: boolean; broker: boolean; helper: boolean };
  busy: boolean;
  /** The seat a carried creature is over, if any. */
  overSeat: string | null;
  onStall: (opener: Opener) => void;
  onBroker: (opener: Opener) => void;
  onHelper: (opener: Opener) => void;
  onBoard: (opener: Opener) => void;
}) {
  const brokerAt = { x: stall.x + BROKER_AT.x, y: stall.y + BROKER_AT.y };
  return (
    <>
      {/* The people, then the targets over them: a plate is the one cue that a thing can be clicked. */}
      {broker !== undefined && seat !== null && built && (
        <At
          x={g.X(brokerAt.x)}
          y={g.Y(brokerAt.y)}
          class="vy-stand"
          z={depthOf(brokerAt.x, brokerAt.y)}
        >
          <StandingCreature creature={broker} scale={g.s} />
        </At>
      )}
      {built && (
        <CanvasTarget
          g={g}
          x={stall.x + STALL_BOX.x}
          y={stall.y + STALL_BOX.y}
          w={STALL_BOX.w}
          h={STALL_BOX.h}
          label="The shard stall. Open the exchange"
          plate="Exchange"
          plateAt={STALL_PLATE_AT}
          expanded={open.stall}
          onClick={onStall}
        />
      )}
      {corner !== null && (
        <BuildersCorner
          g={g}
          at={corner}
          place="market"
          helper={helper}
          open={{ board: open.board, helper: open.helper }}
          over={overSeat}
          busy={busy}
          phase={built ? 'adding' : 'building'}
          marker="helper"
          onBoard={onBoard}
          onHelper={onHelper}
        />
      )}
      {built && seat !== null && (
        <SeatTarget
          g={g}
          box={{ x: brokerAt.x, y: brokerAt.y, w: CREATURE_PX, h: CREATURE_PX }}
          occupant={
            broker === undefined ? undefined : { name: creatureName(broker), level: broker.level }
          }
          emptyPlate="Broker"
          seat={seat.id}
          over={overSeat}
          labels={{
            free: 'The broker seat: nobody trades here. Choose a creature',
            taken:
              broker === undefined
                ? ''
                : `${creatureName(broker)}, level ${String(broker.level)}, the broker. ${sayText(brokerLine(seat))} Open the broker`,
          }}
          expanded={open.broker}
          marker="seat"
          busy={busy}
          onClick={onBroker}
        />
      )}
    </>
  );
}
