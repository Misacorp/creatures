/**
 * The Bonfire as a canvas (the rule is "A place is a canvas" in `ux-patterns.md`): the fire in its meadow fills the view and everything
 * is done by clicking something in it. Nothing scrolls. The place opens straight on this scene (no page under it); the HUD's back
 * leaves for the valley.
 *
 * The fire's one idea is that creatures chill round it (Misa, 2026-11-15), as in the living room: the creatures resting round it are
 * the scene, each a tap with its plate (level, name and the experience it gained this visit; the tap opens that creature in the right
 * drawer); other players' creatures sit among them (a tap shows their owner's plate, as at the Forge), and "+N more" stands for the
 * resting creatures that did not get a seat (opens the left drawer with everyone resting). A creature of the tray opens the same
 * drawer, as everywhere in the valley (UX audit U03).
 *
 * The hearth's project is somewhere else: the builders' corner (`BuildersCorner`), clearly apart near the bottom of the screen and
 * there only while a project is being built. The table opens the project board (left drawer); the helper's seat beside it picks who
 * helps build (right drawer; a creature carried from the tray onto it is posted), and its helper hammers there, not at the fire. With
 * the hearth at its top level the corner goes, the fire's area takes the space, and the fire itself opens the board.
 *
 * What a click opens follows the side rule (`PlaceCanvas`): the right drawer is for the one thing that was clicked (a creature, the
 * helper's seat), the left for the collections that belong to no one spot (the project board, everyone resting). A phone shows the open
 * panel as its own page. The scene keeps one size and place for the whole visit; drawers lie over its edges.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { clampToArea } from './creature-drag';
import type { Creature, GameState, ValleyVisit } from '../api';
import { creatureName } from '../game';
import { dropOutcome } from '../slot-outcome';
import { Nameplate } from '../ui/Nameplate';
import type { CommonsActions, CommonsStart } from './CommonsBoard';
import { FireCreature, RestingList } from './BonfirePanels';
import { NO_TAG_STATE } from './CreatureSummary';
import { BuildersCorner, cornerWords } from './BuildersCorner';
import { CanvasTarget, PlaceCanvas, type CanvasPanel, type Opener } from './PlaceCanvas';
import { Draggable, PLATES_Z } from './PlaceScene';
import { CanvasTray, useCanvasDrop } from './Tray';
import type { TrayInput } from './tray-state';
import { SceneFrame, type SceneGeometry } from './SceneFrame';
import { At, Pic } from './parts';
import { StandingCreature } from './StandingCreature';
import { trayCardPanel } from './tray-card';
import {
  atTheFire,
  bonfireCalm,
  fireSpots,
  moreCount,
  moreLabel,
  moreSpot,
  MORE_TARGET_CSS,
  restingOf,
  visitorsOf,
  type FireSpot,
} from './bonfire-cast';
import { bonfireBlocks, bonfireFit, bonfireSceneDraw, fireTarget } from './bonfire-canvas';
import { communalDrop, cornerState, helperDrop } from './builders-corner';
import { commonsOf, hearthLine, placeOf } from './commons-view';
import { CREATURE_PX } from './place-cast';
import { groundArea, resettlePlaced, settleOnGround } from './place-ground';
import { placeLayout, placeScale } from './place-layout';
import { HelperPanel, projectBoardPanel } from './place-panels';
import { whereLine } from './paddock-canvas';
import { usePlaceDrawers } from './use-place-drawers';
import { depthOf } from './valley-logic';
import { WARMING_FLAME } from './valley-art';
import { GRAND_LEVEL, bonfireName } from './valley-places';
import type { Rect } from './valley-art';

/** The right drawer: the one thing that was clicked. */
type Right =
  | { kind: 'creature'; id: string; from: Opener | null }
  | { kind: 'tray'; id: string; from: Opener | null }
  | { kind: 'helper'; from: Opener | null };

/** The left drawer: a collection. */
type Left = { kind: 'board' | 'resting'; from: Opener | null };

/** A creature held by a hand: above every creature, below the nameplates. */
const LIFTED_Z = PLATES_Z - 1;

/** Where a hand put a resting creature down, in scene pixels from the fire art's top-left (display only, never sent to the server). */
type Placed = Readonly<Record<string, { x: number; y: number }>>;

/** The helper spot's drop id: a creature dropped on it (from the tray) is posted as the hearth's helper. */

const NO_STUDENTS: ReadonlySet<string> = new Set();

export function BonfireCanvas({
  creatures,
  visit,
  trayInput,
  onOpenPaddock,
  level,
  commons,
  acorns = 0,
  busy = false,
  error = null,
  onDismissError,
  tagState = NO_TAG_STATE,
  start = {},
}: {
  creatures: readonly Creature[];
  visit: ValleyVisit;
  /** The creature tray under the scene (as at the Forge): what each creature is doing. */
  trayInput: TrayInput;
  /** The tray card's way on: the Paddock, where a creature is managed. */
  onOpenPaddock: () => void;
  /** The bonfire's place level (1 until the commons grow it). */
  level: number;
  /** The hearth's project board (the commons): its gifts and its helper seat; absent leaves the fire with no project. */
  commons?: CommonsActions | undefined;
  /** The player's Acorns (the `bait` balance). */
  acorns?: number;
  busy?: boolean;
  /** The server's last error: a line under the scene (`PlaceCanvas`). */
  error?: string | null;
  onDismissError?: (() => void) | undefined;
  /** What a creature's tags read in its drawer (lounging, first on server); absent shows none of those. */
  tagState?: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  /** What is open at the start (the workbench and the tests show each). */
  start?: CommonsStart & { sheet?: boolean; resting?: boolean; helper?: boolean };
}) {
  const drawers = usePlaceDrawers<Right, Left>(() => ({
    right: start.helper === true ? { kind: 'helper', from: null } : null,
    left:
      start.sheet === true || start.view !== undefined
        ? { kind: 'board', from: null }
        : start.resting === true
          ? { kind: 'resting', from: null }
          : null,
  }));
  const { right, left } = drawers;
  const [peek, setPeek] = useState<string | null>(null);
  // Resting creatures a hand has moved: where each now stands, from the fire. Positions are display-only, as in the Paddock.
  const [placed, setPlaced] = useState<Placed>({});

  const art = bonfireName(level);
  const grand = level >= GRAND_LEVEL;
  const resting = useMemo(() => restingOf(creatures, visit), [creatures, visit]);
  const visitors = useMemo(() => visitorsOf(visit), [visit]);
  const fireside = useMemo(
    () => atTheFire(resting, visitors, visit.settledAt),
    [resting, visitors, visit],
  );
  // A creature that left the fire forgets where a hand put it (it takes a seat again when it comes back).
  const firesideKey = fireside.map((r) => r.creature.id).join(',');
  useEffect(() => {
    const here = new Set(firesideKey.split(','));
    setPlaced((was) => {
      const kept = Object.entries(was).filter(([id]) => here.has(id));
      return kept.length === Object.keys(was).length ? was : Object.fromEntries(kept);
    });
  }, [firesideKey]);
  const block = commonsOf(visit);
  const place = placeOf(block, 'bonfire');
  const hearth = block === null ? null : hearthLine(block.hearthBp);
  const calm = bonfireCalm(resting);
  // What the builders' corner shows (the one show rule), the scaffolding round the fire, and the pile in the corner.
  const { pile, helper, post, steps } = cornerState(visit, 'bonfire', commons, creatures);
  const corner = pile !== null;
  const material = pile?.material;
  const size = pile?.size;
  const draw = useMemo(
    () =>
      bonfireSceneDraw(
        art,
        steps,
        material === undefined || size === undefined ? null : { material, size },
      ),
    [art, steps, material, size],
  );

  // A creature of the tray dragged onto the helper spot is posted as the hearth's helper; a drag never opens a drawer.
  const hand = useCanvasDrop({
    busy,
    onDrop: (creatureId, seatId) => {
      if (seatId === null) return dropOutcome('none', null, null, 'Cancelled.');
      if (seatId === communalDrop('bonfire')) {
        return helperDrop('bonfire', creatureId, post, commons)
          ? dropOutcome('valid', null, null, '')
          : dropOutcome('none', null, null, '');
      }
      return dropOutcome('none', null, null, '');
    },
  });

  // --- The drawers' panels ---

  const words = cornerWords('bonfire');
  let rightPanel: CanvasPanel | null = null;
  if (right?.kind === 'creature') {
    const whole = creatures.find((c) => c.id === right.id);
    if (whole !== undefined) {
      rightPanel = {
        title: creatureName(whole),
        closeOnly: true,
        returnFocusTo: right.from,
        backLabel: words.back,
        onClose: drawers.closeRight,
        children: (
          <FireCreature
            key={right.id}
            creature={whole}
            resting={resting.find((r) => r.creature.id === right.id)}
            where={whereLine(whole, visit, NO_STUDENTS)}
            tagState={tagState}
            helper={post}
            busy={busy}
            onClose={drawers.closeRight}
          />
        ),
      };
    }
  } else if (right?.kind === 'tray') {
    const whole = creatures.find((c) => c.id === right.id);
    if (whole !== undefined) {
      rightPanel = trayCardPanel({
        creature: whole,
        input: trayInput,
        tagState,
        from: right.from,
        backLabel: words.back,
        onPaddock: onOpenPaddock,
        onClose: drawers.closeRight,
      });
    }
  } else if (right?.kind === 'helper' && post !== undefined) {
    rightPanel = {
      title: words.drawer,
      closeOnly: true,
      returnFocusTo: right.from,
      onClose: drawers.closeRight,
      children: (
        <HelperPanel
          visit={visit}
          creatures={creatures}
          helper={post}
          onClose={drawers.closeRight}
          place="bonfire"
          title={words.who}
          backLabel={words.back}
        />
      ),
    };
  }

  let leftPanel: CanvasPanel | null = null;
  if (left?.kind === 'board') {
    leftPanel = projectBoardPanel('bonfire', {
      visit,
      creatures,
      acorns,
      busy,
      commons,
      start,
      intro: hearth === null ? undefined : <p class="sp-note">{hearth}</p>,
      from: left.from,
      onClose: drawers.closeLeft,
    });
  } else if (left?.kind === 'resting') {
    leftPanel = {
      title: 'Resting by the fire',
      closeOnly: true,
      returnFocusTo: left.from,
      onClose: drawers.closeLeft,
      children: (
        <RestingList
          resting={resting}
          onPick={(id) => {
            drawers.openRight({ kind: 'creature', id, from: null });
          }}
        />
      ),
    };
  }

  // --- The scene ---

  const scene = (
    <SceneFrame
      key="fire"
      id="bonfire"
      label="Bonfire"
      draw={draw}
      onLeave={drawers.closeTop}
      scaleFor={(width, height) => placeScale(width, height, bonfireFit(grand, corner))}
    >
      {(g) => {
        const lay = placeLayout(g, bonfireFit(grand, corner));
        const box = lay.box;
        const spots = fireSpots(fireside, box, g, { grand });
        // "+N more" counts the player's own resting creatures that did not get a seat (a visitor's seat is not one of them). The scene
        // keeps room for its button under the front seat (`bonfireFit`), so it is never cut off at the bottom.
        const more = moreCount(resting.length, spots.filter((s) => s.owner === undefined).length);
        const moreAt = moreSpot(box, g.s, grand);
        const fire = fireTarget(grand);
        return (
          <BonfireInside
            g={g}
            art={box}
            spots={spots}
            helper={helper}
            corner={lay.corner}
            fire={corner ? null : { x: box.x + fire.x, y: box.y + fire.y, w: fire.w, h: fire.h }}
            more={more}
            moreAt={moreAt}
            over={hand.over}
            ground={{
              area: groundArea(g, lay.horizon),
              blocks: bonfireBlocks(g, lay, grand),
              placed,
              onPlace: (id, at) => {
                setPlaced((was) => ({ ...was, [id]: at }));
              },
            }}
            open={{
              board: left?.kind === 'board',
              resting: left?.kind === 'resting',
              restingId: right?.kind === 'creature' ? right.id : null,
              helper: right?.kind === 'helper',
            }}
            hearthOpen={place?.state === 'open'}
            peek={peek}
            busy={busy}
            onPeek={setPeek}
            onCreature={(id, opener) => {
              drawers.openRight({ kind: 'creature', id, from: opener });
            }}
            onHelper={(opener) => {
              drawers.openRight({ kind: 'helper', from: opener });
            }}
            onFire={(opener) => {
              drawers.openLeft({ kind: 'board', from: opener });
            }}
            onMore={(opener) => {
              drawers.openLeft({ kind: 'resting', from: opener });
            }}
          />
        );
      }}
    </SceneFrame>
  );

  return (
    <div class="pc-host" {...hand.host}>
      <PlaceCanvas
        label="Bonfire"
        scene={scene}
        left={leftPanel}
        right={rightPanel}
        error={error}
        {...(onDismissError === undefined ? {} : { onDismissError })}
        below={
          <CanvasTray
            creatures={creatures}
            input={trayInput}
            label="Creatures to post"
            tapLabel="Shows its card."
            drag={hand.drag}
            filterBusy
            live={calm === '' ? undefined : calm}
            onPick={(id) => {
              drawers.openRight({ kind: 'tray', id, from: null });
            }}
          />
        }
      />
    </div>
  );
}

/** What stands in the scene over its canvas: the creatures, the corner, the fire and "+N more", each real button a `CanvasTarget`. */
function BonfireInside({
  g,
  art,
  spots,
  helper,
  corner,
  fire,
  more,
  moreAt,
  open,
  over,
  ground,
  hearthOpen,
  peek,
  busy,
  onPeek,
  onCreature,
  onHelper,
  onFire,
  onMore,
}: {
  g: SceneGeometry;
  /** The fire's art box (scene pixels): resting creatures face it. */
  art: { x: number; y: number; width: number };
  spots: readonly FireSpot[];
  helper: Creature | undefined;
  /** The builders' corner's top-left (scene pixels), or null when the hearth has no project being built. */
  corner: { x: number; y: number } | null;
  /** The fire's own target: only when there is no corner (its table opens the board then). */
  fire: { x: number; y: number; w: number; h: number } | null;
  more: number;
  moreAt: { x: number; y: number };
  open: { board: boolean; resting: boolean; restingId: string | null; helper: boolean };
  /** The seat a tray creature is carried over, if any. */
  over: string | null;
  /** What a hand moving a resting creature needs: the ground it may stand on, what it may not stand over, and where each one was put. */
  ground: {
    area: Rect;
    blocks: readonly Rect[];
    placed: Placed;
    onPlace: (id: string, at: { x: number; y: number }) => void;
  };
  hearthOpen: boolean;
  peek: string | null;
  busy: boolean;
  onPeek: (id: string | null) => void;
  onCreature: (id: string, opener: Opener) => void;
  onHelper: (opener: Opener) => void;
  onFire: (opener: Opener) => void;
  onMore: (opener: Opener) => void;
}) {
  const [held, setHeld] = useState<{ id: string; x: number; y: number } | null>(null);
  const heldNow = useRef(held);
  heldNow.current = held;
  // Where each resting creature stands now: its seat, or where a hand put it (kept on the ground), or under the hand.
  const middle = art.x + art.width / 2;
  const placedAt = (id: string): { x: number; y: number } | undefined => {
    const mine = ground.placed[id];
    return mine === undefined
      ? undefined
      : clampToArea(ground.area, art.x + mine.x, art.y + mine.y);
  };
  // The seats may have turned over since a hand put a creature down: a seat that now lands on one is the one that stays, the placed
  // creature is settled to the nearest free spot (a held one is under the hand, not on the ground).
  const settled = resettlePlaced(
    spots.flatMap((spot) => {
      const at = placedAt(spot.creature.id);
      return at === undefined || held?.id === spot.creature.id
        ? []
        : [{ id: spot.creature.id, ...at }];
    }),
    spots.filter((spot) => ground.placed[spot.creature.id] === undefined),
    ground.area,
    ground.blocks,
    g.s,
  );
  const stands = spots.map((spot) => {
    const mine = ground.placed[spot.creature.id];
    const at =
      held?.id === spot.creature.id
        ? held
        : mine === undefined
          ? spot
          : (settled[spot.creature.id] ?? spot);
    // A creature moved by hand faces the fire from whichever side it stands.
    const flip =
      mine === undefined && held?.id !== spot.creature.id ? spot.flip : at.x + 8 > middle;
    return { ...spot, x: at.x, y: at.y, flip };
  });
  return (
    <>
      {/* The creatures, then the targets over them: a plate is the one cue that a thing can be clicked. */}
      {stands.map((spot) => (
        <At
          key={spot.creature.id}
          x={g.X(spot.x)}
          y={g.Y(spot.y)}
          class="vy-stand"
          z={held?.id === spot.creature.id ? LIFTED_Z : depthOf(spot.x, spot.y)}
        >
          <StandingCreature creature={spot.creature} scale={g.s} flip={spot.flip} />
          {spot.warm && (
            <span class="vy-flame" aria-hidden="true">
              <Pic sprite={WARMING_FLAME} scale={g.s} />
            </span>
          )}
        </At>
      ))}
      {fire !== null && (
        <CanvasTarget
          g={g}
          {...fire}
          label="The hearth. Open the hearth's page"
          plate="Hearth"
          plateAt={fire.h + 2}
          expanded={open.board}
          onClick={onFire}
        />
      )}
      {corner !== null && (
        <BuildersCorner
          g={g}
          at={corner}
          place="bonfire"
          helper={helper}
          open={{ board: open.board, helper: open.helper }}
          over={over}
          busy={busy}
          phase={hearthOpen ? 'open' : 'building'}
          onBoard={onFire}
          onHelper={onHelper}
        />
      )}
      {stands.map((spot) => {
        const name = creatureName(spot.creature);
        const visitor = spot.owner !== undefined;
        const peeking = visitor && peek === spot.creature.id;
        const z = PLATES_Z + depthOf(spot.x, spot.y);
        const id = spot.creature.id;
        return (
          <span key={id}>
            <Draggable
              x={spot.x}
              y={spot.y}
              g={g}
              hand={{
                area: ground.area,
                lifted: held?.id === id,
                onHold: (x, y) => {
                  setHeld({ id, x, y });
                },
                onDrop: () => {
                  // Put down: anywhere on the ground, but never over a tree, the fire, the corner or another creature.
                  const at = heldNow.current;
                  setHeld(null);
                  if (at === null || at.id !== id) return;
                  const to = settleOnGround(
                    at,
                    ground.area,
                    ground.blocks,
                    stands.filter((o) => o.creature.id !== id),
                    g.s,
                  );
                  ground.onPlace(id, { x: to.x - art.x, y: to.y - art.y });
                },
              }}
            >
              <CanvasTarget
                g={g}
                x={spot.x}
                y={spot.y}
                w={CREATURE_PX}
                h={CREATURE_PX}
                z={z}
                label={
                  visitor
                    ? `${spot.owner ?? ''}'s ${name}, level ${String(spot.creature.level)}, visiting the fire. Show who`
                    : `${name}, level ${String(spot.creature.level)}, ${spot.where}${spot.warm ? ', warming up' : ''}. Show this creature`
                }
                {...(peeking
                  ? {}
                  : {
                      plate: visitor ? '' : name,
                      plateMeta: {
                        level: spot.creature.level,
                        ...(spot.owner === undefined ? {} : { owner: spot.owner }),
                        ...(spot.gained > 0 ? { gain: spot.gained } : {}),
                      },
                      plateAt: CREATURE_PX + 1,
                    })}
                expanded={visitor ? peeking : open.restingId === spot.creature.id}
                onClick={(opener) => {
                  if (visitor) onPeek(peeking ? null : spot.creature.id);
                  else onCreature(spot.creature.id, opener);
                }}
              />
            </Draggable>
            {peeking && (
              <At
                x={g.X(spot.x + CREATURE_PX / 2)}
                y={g.Y(spot.y + CREATURE_PX) + 2}
                class="vy-feet-plate vy-over"
                z={z}
              >
                <Nameplate size="sm" level={spot.creature.level} owner={spot.owner}>
                  {name}
                </Nameplate>
              </At>
            )}
          </span>
        );
      })}
      {more > 0 && (
        <CanvasTarget
          g={g}
          x={moreAt.x - 14}
          y={moreAt.y}
          w={28}
          h={Math.ceil(MORE_TARGET_CSS / g.s)}
          z={PLATES_Z}
          label={`${moreLabel(more)}: show everyone resting`}
          plate={moreLabel(more)}
          plateAt={0}
          expanded={open.resting}
          onClick={onMore}
        />
      )}
    </>
  );
}
