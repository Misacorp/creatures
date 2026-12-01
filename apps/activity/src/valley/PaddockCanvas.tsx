/**
 * The Paddock as a canvas (the rule is "A place is a canvas" in `ux-patterns.md`): the yard fills the view, the creatures at home roam in
 * it and everything is done by clicking something in it. Nothing scrolls. The place opens straight on this scene; the HUD's back leaves
 * for the valley.
 *
 * - A roaming creature is a tap with its plate (level and name): it opens in the right drawer (`CreatureHub`: where it is, help build, and
 *   "Open its page", the Creatures page's page as the next step). A hand still picks it up and puts it down anywhere in the yard (a drag
 *   never opens a drawer). The roamers stay on the yard's ground: inside the trees, below the horizon (`yardFor`).
 * - A creature of the tray opens the same drawer (UX audit U03); carried onto the helper spot it is posted as the helper, carried into
 *   the yard it comes home (a creature posted at a place's builders' seat leaves it).
 * - The gate is a tap while newcomers wait (they stand at it, at most two drawn): the right drawer holds the waiting catches, keep or
 *   release (`GatePanel`; the gate's auto-answer line is on each card).
 * - "Creatures" under the meadow (or "+N more" when not all fit) opens the left drawer with the whole Creatures page (`Collection`: find,
 *   filter, cards, pages). The waiting catches are not repeated there: they are at the gate.
 * - The project lives in the builders' corner (`BuildersCorner`), only while one is being built: its table opens the board (left
 *   drawer), its helper seat picks who helps build (right drawer). A helper posted at the Paddock hammers there.
 *
 * What a click opens follows the side rule (`PlaceCanvas`): the right drawer is for the one thing clicked, the left for collections. A
 * phone shows the open panel as its own page. The scene keeps one size and place for the whole visit; drawers lie over its edges.
 */
import type { ComponentProps } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Creature, ValleyVisit } from '../api';
import { Collection } from '../Collection';
import { creatureName } from '../game';
import { dropOutcome } from '../slot-outcome';
import { usePrefersReducedMotion } from '../hooks';
import type { PendingCatch } from '../talent-types';
import { type CommonsActions, type CommonsStart } from './CommonsBoard';
import { BuildersCorner, cornerWords } from './BuildersCorner';
import { CreatureHub, CreatureStep, GatePanel } from './PaddockPanels';
import { CanvasTarget, PanelBody, PlaceCanvas, type CanvasPanel, type Opener } from './PlaceCanvas';
import { Draggable, PLATES_Z } from './PlaceScene';
import { SceneFrame, type SceneGeometry } from './SceneFrame';
import { At, isStill, useTick } from './parts';
import { StandingCreature } from './StandingCreature';
import { moreLabel } from './bonfire-cast';
import { cornerState } from './builders-corner';
import { commonsOf, placeOf } from './commons-view';
import {
  signBox,
  gateSpots,
  gateTarget,
  paddockDrop,
  YARD_DROP,
  yardFits,
  yardFor,
  PADDOCK_EVERYONE,
  PADDOCK_HAS_ROW,
  paddockFit,
  paddockLayout,
  paddockSceneDraw,
  roamersOf,
  whereLine,
} from './paddock-canvas';
import { CREATURE_PX } from './place-cast';
import { placeScale } from './place-layout';
import { EveryoneList, HelperPanel, projectBoardPanel } from './place-panels';
import { plateGap } from './place-plates';
import { seatAt } from './seat-parts';
import { CanvasTray, useCanvasDrop } from './Tray';
import type { TrayInput } from './tray-state';
import { useRoamers } from './use-roamers';
import { usePlaceDrawers } from './use-place-drawers';
import { depthOf } from './valley-logic';
import type { Rect } from './valley-art';

/** A creature held by a hand: above every creature, below the nameplates. */
const LIFTED_Z = PLATES_Z - 1;
/** Roamers step 8 times a second. */
const TICK_MS = 125;

/** The right drawer: the one thing that was clicked. */
type Right =
  | { kind: 'creature'; id: string; step: 'hub' | 'page'; from: Opener | null }
  | { kind: 'gate'; from: Opener | null }
  | { kind: 'helper'; from: Opener | null };

/** The left drawer: a collection. */
type Left = { kind: 'board' | 'creatures'; from: Opener | null };

/** What the canvas can open at the start (the workbench and the tests show each). */
export type PaddockStart = CommonsStart & {
  sheet?: boolean;
  creatures?: boolean;
  helper?: boolean;
  gate?: boolean;
  /** A creature's drawer, and the step it opens on. */
  creature?: string;
  page?: boolean;
};

export interface PaddockCanvasProps {
  /** What the Creatures page reads and does (the left drawer is that page): the game's state, gear, actions and the popover's "View". */
  collection: ComponentProps<typeof Collection>;
  visit: ValleyVisit;
  /** The Paddock's project board and communal seat; absent leaves the yard with no project. */
  commons?: CommonsActions | undefined;
  acorns?: number;
  /** Who sits at the School's bench (they are not in the yard). */
  studying?: ReadonlySet<string>;
  /** What each creature in the row under the scene is doing (variation A, `PADDOCK_VARIATION`); absent leaves the row out. */
  trayInput?: TrayInput | undefined;
  /** The server's last error: a line under the scene (`PlaceCanvas`). */
  error?: string | null;
  onDismissError?: (() => void) | undefined;
  start?: PaddockStart;
}

/** The yard under a point: the scene's box, unless a drawer lies over it there. */
export function yardAt(x: number, y: number): string | null {
  if (typeof document === 'undefined') return null;
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest('.pc-side, .pc-page') !== null) return null;
    if (el.closest('.vy-scene-box') !== null) return YARD_DROP;
  }
  return null;
}

export function PaddockCanvas({
  collection,
  visit,
  commons,
  acorns = 0,
  studying = new Set<string>(),
  trayInput,
  error = null,
  onDismissError,
  start = {},
}: PaddockCanvasProps) {
  const { state, gear, busy } = collection;
  const creatures = state.creatures;
  const drawers = usePlaceDrawers<Right, Left>(() => ({
    right:
      start.creature !== undefined
        ? {
            kind: 'creature',
            id: start.creature,
            step: start.page === true ? 'page' : 'hub',
            from: null,
          }
        : start.gate === true
          ? { kind: 'gate', from: null }
          : start.helper === true
            ? { kind: 'helper', from: null }
            : null,
    left:
      start.sheet === true || start.view !== undefined
        ? { kind: 'board', from: null }
        : start.creatures === true
          ? { kind: 'creatures', from: null }
          : null,
  }));
  const { right, left } = drawers;

  // The popover's "View" (a creature in another scene): that creature's page, in the right drawer.
  const request = collection.openRequest ?? null;
  const handled = collection.onOpenHandled;
  useEffect(() => {
    if (request === null) return;
    if (creatures.some((c) => c.id === request)) {
      drawers.openRight({ kind: 'creature', id: request, step: 'page', from: null });
    }
    handled?.();
  }, [request]);

  const block = commonsOf(visit);
  const place = placeOf(block, 'paddock');
  // What the builders' corner shows (the one show rule), the scaffolding rising on the art, and the pile in the corner.
  const { pile, helper, post, steps } = cornerState(visit, 'paddock', commons, creatures);
  const corner = pile !== null;
  const roamers = useMemo(
    () => roamersOf(creatures, visit, post?.creatureId ?? null, studying),
    [creatures, visit, post?.creatureId, studying],
  );
  const waiting = state.pending;
  const material = pile?.material;
  const size = pile?.size;
  const draw = useMemo(
    () =>
      paddockSceneDraw(
        steps,
        material === undefined || size === undefined ? null : { material, size },
      ),
    [steps, material, size],
  );

  // --- The creature row under the scene (variation A): a tap opens the creature's drawer; a creature carried onto the helper spot is
  // posted as the helper, and one carried into the yard comes home ---

  const hand = useCanvasDrop({
    busy,
    locate: (pt) => seatAt(pt.x, pt.y) ?? yardAt(pt.x, pt.y),
    onDrop: (creatureId, dropId) => {
      const drop = paddockDrop(creatureId, dropId, post?.creatureId ?? null, block?.communal ?? []);
      if (drop.kind === 'none') {
        return dropOutcome('none', null, null, drop.cancelled ? 'Cancelled.' : '');
      }
      if (commons === undefined) return dropOutcome('none', null, null, '');
      // Home is the Paddock: a creature posted at a place's builders' seat comes back by clearing that seat, the game's own post action.
      if (drop.kind === 'help') void commons.post('paddock', creatureId);
      else void commons.post(drop.place, null);
      return dropOutcome('valid', null, null, '');
    },
  });

  const openGate = (): void => {
    drawers.openRight({ kind: 'gate', from: null });
  };

  // --- The drawers' panels ---

  const words = cornerWords('paddock');
  let rightPanel: CanvasPanel | null = null;
  if (right?.kind === 'creature') {
    const one = creatures.find((c) => c.id === right.id);
    if (one !== undefined) {
      const hub = right.step === 'hub';
      rightPanel = {
        title: creatureName(one),
        // The page's own head has the Back (to the hub); the hub's first step has none but the X.
        wizard: !hub,
        returnFocusTo: right.from,
        backLabel: words.back,
        onClose: drawers.closeRight,
        children: hub ? (
          <CreatureHub
            key={`hub-${right.id}`}
            creature={one}
            state={state}
            where={whereLine(one, visit, studying)}
            helper={post}
            busy={busy}
            onPage={() => {
              drawers.setRight({ ...right, step: 'page' });
            }}
            onClose={drawers.closeRight}
          />
        ) : (
          <CreatureStep
            key={`page-${right.id}`}
            creature={one}
            state={state}
            gear={gear}
            busy={busy}
            actions={collection}
            loadGames={collection.loadGames}
            onBack={() => {
              drawers.setRight({ ...right, step: 'hub' });
            }}
            onAnswerCatch={openGate}
          />
        ),
      };
    }
  } else if (right?.kind === 'gate') {
    rightPanel = {
      title: 'The gate',
      returnFocusTo: right.from,
      backLabel: words.back,
      onClose: drawers.closeRight,
      children: <GatePanel state={state} busy={busy} actions={collection.catchActions} />,
    };
  } else if (right?.kind === 'helper' && post !== undefined) {
    rightPanel = {
      title: words.drawer,
      wizard: true,
      returnFocusTo: right.from,
      onClose: drawers.closeRight,
      children: (
        <HelperPanel
          visit={visit}
          creatures={creatures}
          helper={post}
          onClose={drawers.closeRight}
          place="paddock"
          title={words.who}
          backLabel={words.back}
        />
      ),
    };
  }

  let leftPanel: CanvasPanel | null = null;
  if (left?.kind === 'board') {
    leftPanel = projectBoardPanel('paddock', {
      visit,
      creatures,
      acorns,
      busy,
      commons,
      start,
      from: left.from,
      onClose: drawers.closeLeft,
    });
  } else if (left?.kind === 'creatures') {
    leftPanel = {
      title: 'Creatures',
      returnFocusTo: left.from,
      onClose: drawers.closeLeft,
      children:
        PADDOCK_EVERYONE === 'A' ? (
          <EveryoneList
            rows={creatures.map((c) => ({ creature: c, note: whereLine(c, visit, studying) }))}
            label="Your creatures"
            onPick={(id) => {
              drawers.openRight({ kind: 'creature', id, step: 'hub', from: null });
            }}
          />
        ) : (
          <PanelBody>
            <Collection
              {...collection}
              openRequest={null}
              onOpenHandled={undefined}
              catchesElsewhere={openGate}
            />
          </PanelBody>
        ),
    };
  }

  // --- The scene ---

  const scene = (
    <SceneFrame
      key="yard"
      id="paddock"
      label="Paddock"
      draw={draw}
      onLeave={drawers.closeTop}
      scaleFor={(width, height) => placeScale(width, height, paddockFit(corner))}
    >
      {(g) => {
        const lay = paddockLayout(g, corner);
        return (
          <PaddockInside
            key={`${String(g.W)}-${String(g.H)}-${String(g.s)}`}
            g={g}
            box={lay.box}
            yardOf={(stop) => yardFor(g, lay, stop)}
            sign={signBox(g, lay)}
            corner={lay.corner}
            roamers={roamers}
            waiting={waiting}
            helper={helper}
            over={hand.over}
            open={{
              board: left?.kind === 'board',
              creatures: left?.kind === 'creatures',
              creatureId: right?.kind === 'creature' ? right.id : null,
              gate: right?.kind === 'gate',
              helper: right?.kind === 'helper',
            }}
            hearthOpen={place?.state === 'open'}
            busy={busy}
            onCreature={(id, opener) => {
              drawers.openRight({ kind: 'creature', id, step: 'hub', from: opener });
            }}
            onGate={(opener) => {
              drawers.openRight({ kind: 'gate', from: opener });
            }}
            onHelper={(opener) => {
              drawers.openRight({ kind: 'helper', from: opener });
            }}
            onBoard={(opener) => {
              drawers.openLeft({ kind: 'board', from: opener });
            }}
            onCreatures={(opener) => {
              drawers.openLeft({ kind: 'creatures', from: opener });
            }}
          />
        );
      }}
    </SceneFrame>
  );

  return (
    <div class="pc-host" {...hand.host}>
      <PlaceCanvas
        label="Paddock"
        scene={scene}
        left={leftPanel}
        right={rightPanel}
        error={error}
        {...(onDismissError === undefined ? {} : { onDismissError })}
        below={
          PADDOCK_HAS_ROW && trayInput !== undefined ? (
            <CanvasTray
              creatures={creatures}
              input={trayInput}
              label="Your creatures"
              tapLabel="Shows its card."
              drag={hand.drag}
              filterBusy
              onPick={(id) => {
                drawers.openRight({ kind: 'creature', id, step: 'hub', from: null });
              }}
            />
          ) : undefined
        }
      />
      {roamers.length === 0 && waiting.length === 0 && (
        <p class="visually-hidden" role="status">
          Nobody is home
        </p>
      )}
    </div>
  );
}

/** What stands in the scene over its canvas: the roamers, the gate, the corner and the "Creatures" button, each tap a `CanvasTarget`. */
function PaddockInside({
  g,
  box,
  yardOf,
  sign,
  corner,
  roamers,
  waiting,
  helper,
  over,
  open,
  hearthOpen,
  busy,
  onCreature,
  onGate,
  onHelper,
  onBoard,
  onCreatures,
}: {
  g: SceneGeometry;
  /** The paddock art's box (scene pixels): the gate stands from its top-left. */
  box: { x: number; y: number; width: number; height: number };
  /** The yard the creatures roam, cut short at `stop` (a sprite short of the gate where newcomers wait). */
  yardOf: (stop: number) => Rect;
  /** The gate sign's box (scene pixels): the "Creatures" button, drawn in the scene's art. */
  sign: { x: number; y: number; w: number; h: number };
  /** The builders' corner's top-left (scene pixels), or null when the Paddock has no project being built. */
  corner: { x: number; y: number } | null;
  roamers: readonly Creature[];
  waiting: readonly PendingCatch[];
  helper: Creature | undefined;
  /** The seat a tray creature is carried over, if any. */
  over: string | null;
  open: {
    board: boolean;
    creatures: boolean;
    creatureId: string | null;
    gate: boolean;
    helper: boolean;
  };
  hearthOpen: boolean;
  busy: boolean;
  onCreature: (id: string, opener: Opener) => void;
  onGate: (opener: Opener) => void;
  onHelper: (opener: Opener) => void;
  onBoard: (opener: Opener) => void;
  onCreatures: (opener: Opener) => void;
}) {
  // The meadow stops a sprite short of the gate's tap, where the newcomers wait: no roamer's tap covers it.
  const gates = gateSpots(waiting.length);
  const gate = gateTarget();
  const area = yardOf(gates.length === 0 ? Infinity : box.x + gate.x - CREATURE_PX - 1);
  const fit = yardFits(area, plateGap(g.s));
  const shown = roamers.slice(0, Math.min(roamers.length, fit));
  const more = roamers.length - shown.length;
  return (
    <>
      <Yard g={g} creatures={shown} area={area} openId={open.creatureId} onCreature={onCreature} />
      {/* The newcomers at the gate, then the gate's tap over them. */}
      {gates.map((n, i) => {
        const card = waiting[i];
        return card === undefined ? null : (
          <At
            key={card.id}
            x={g.X(box.x + n.x)}
            y={g.Y(box.y + n.y)}
            class="vy-stand"
            z={depthOf(box.x + n.x, box.y + n.y)}
          >
            <StandingCreature creature={card} scale={g.s} idle={false} />
          </At>
        );
      })}
      {waiting.length > 0 && (
        <CanvasTarget
          g={g}
          x={box.x + gate.x}
          y={box.y + gate.y}
          w={gate.w}
          h={gate.h}
          z={PLATES_Z}
          label={`The gate, ${String(waiting.length)} ${waiting.length === 1 ? 'newcomer waits' : 'newcomers wait'}. Choose what to do`}
          plate={waiting.length === 1 ? 'Newcomer' : 'Newcomers'}
          plateAt={gate.h + 2}
          expanded={open.gate}
          onClick={onGate}
        />
      )}
      {corner !== null && (
        <BuildersCorner
          g={g}
          at={corner}
          place="paddock"
          helper={helper}
          open={{ board: open.board, helper: open.helper }}
          over={over}
          busy={busy}
          phase={hearthOpen ? 'open' : 'building'}
          onBoard={onBoard}
          onHelper={onHelper}
        />
      )}
      <CanvasTarget
        g={g}
        {...sign}
        z={PLATES_Z}
        label={
          more > 0
            ? `${moreLabel(more)}: show all your creatures`
            : 'Creatures: find and open any of your creatures'
        }
        plate={more > 0 ? moreLabel(more) : 'Creatures'}
        expanded={open.creatures}
        onClick={onCreatures}
      />
    </>
  );
}

/**
 * The creatures at home roaming the yard, each a draggable tap that opens its drawer (a drag swallows the click that ends it). A hand
 * carries one over the yard's ground only (never into the sky or over a tree), and it wanders on from where it is put down.
 */
function Yard({
  g,
  creatures,
  area,
  openId,
  onCreature,
}: {
  g: SceneGeometry;
  creatures: readonly Creature[];
  /** The ground the creatures roam and a hand may put one down on. */
  area: Rect;
  openId: string | null;
  onCreature: (id: string, opener: Opener) => void;
}) {
  const reduced = usePrefersReducedMotion();
  const moving = !reduced && !isStill();
  const tick = useTick(TICK_MS, moving);
  const [held, setHeld] = useState<{ id: string; x: number; y: number } | null>(null);
  const people = useRoamers(creatures, tick, moving, area, plateGap(g.s), held);
  return (
    <>
      {people.map((p) => (
        <At
          key={p.key}
          x={g.X(p.x)}
          y={g.Y(p.y)}
          class="vy-stand"
          z={held?.id === p.key ? LIFTED_Z : depthOf(p.x, p.y)}
        >
          <StandingCreature creature={p.creature} scale={g.s} flip={p.flip} idle={false} />
        </At>
      ))}
      {people.map((p) => (
        <Draggable
          key={p.key}
          x={p.x}
          y={p.y}
          g={g}
          hand={{
            area,
            lifted: held?.id === p.key,
            onHold: (x, y) => {
              setHeld({ id: p.key, x, y });
            },
            onDrop: () => {
              setHeld(null);
            },
          }}
        >
          <CanvasTarget
            g={g}
            x={p.x}
            y={p.y}
            w={CREATURE_PX}
            h={CREATURE_PX}
            z={PLATES_Z + depthOf(p.x, p.y)}
            label={`${creatureName(p.creature)}, level ${String(p.creature.level)}, at home in the Paddock. Show this creature`}
            plate={creatureName(p.creature)}
            plateMeta={{ level: p.creature.level }}
            plateAt={CREATURE_PX + 1}
            expanded={openId === p.key}
            onClick={(opener) => {
              onCreature(p.key, opener);
            }}
          />
        </Draggable>
      ))}
    </>
  );
}
