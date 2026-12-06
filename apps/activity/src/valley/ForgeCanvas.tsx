/**
 * The Forge as a canvas (Misa, 2026-11-11; the rule is "A place is a canvas" in `ux-patterns.md`): the forge's interior fills the view
 * and everything is done by clicking something in it. Nothing scrolls. A click on the Forge in the valley opens this directly (Misa,
 * 2026-11-15: no outside view first); the door in it, like the place's Back, returns to the valley.
 *
 * In the scene: an anvil for each one the player owns (with its smith standing at it and a small bubble for what the smith does), then
 * the dashed outline of the next anvil with its price as icons, which opens the buy step; under them three props, each the way into a
 * collection (the plans table, the chest that is the bag, the crate of finished pieces that is the floor); and the furnace, which
 * opens the fire and the project board. Under the scene stay the shelf (scrap, shards, Essence) and the creature tray (a hand can still
 * carry a creature onto an anvil).
 *
 * What a click opens follows the side rule (`PlaceCanvas`): the right drawer is for the one thing that was clicked (an anvil's wizard,
 * `ForgeAnvilPanel`, or the order wizard, `OrderEditor`, or the buy step), the left drawer for the collections that belong to no one
 * spot (the bag, the floor, the plans, the project board). A phone shows the open panel as its own page. Every action is the game's
 * and the server decides.
 */
import { communalDrop, cornerState, helperDrop } from './builders-corner';
import { placeDrop } from './place-drop';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Creature, ValleyVisit } from '../api';
import type { BlueprintView } from '../gear-view';
import { dropOutcome } from '../slot-outcome';
import { Bar } from '../ui/Bar';
import { type CommonsActions } from './CommonsBoard';
import { CommonsFire } from './CommonsFire';
import { useForgeSteps, type ForgeCard } from './forge-steps';
import { Shelf, type ForgeActions, type ForgeStart, type OrderOpen } from './ForgeAnvils';
import { ForgeAnvilPanel, type AnvilStep } from './ForgeAnvilPanel';
import { ForgeBuyPanel } from './ForgeBuyPanel';
import { OrderEditor, type OrderShell } from './OrderEditor';
import { PanelBody, PlaceCanvas, openerOf, type CanvasPanel, type Opener } from './PlaceCanvas';
import { SceneFrame } from './SceneFrame';
import { CanvasTray, useCanvasDrop } from './Tray';
import { ProjectBoardBody } from './place-panels';
import { NO_TAG_STATE } from './CreatureSummary';
import { trayCardPanel, type TrayCard } from './tray-card';
import { type TrayInput } from './tray-state';
import { usePlaceDrawers } from './use-place-drawers';
import { floorTotal } from './forge-canvas';
import { interiorScale, interiorSceneDraw } from './forge-interior';
import { ForgeInside, type CrateRun, type InsideOpen } from './ForgeScenes';
import { RATTLE, RATTLE_LOOPS, RATTLE_STEP_MS } from './crate-view';
import { usePrefersReducedMotion } from '../hooks';
import { anvilName, floorLine } from './forge-view';
import { browserHomeStorage, homeAnswer, lookAtForge, seenInCrate } from './forge-home';
import type { CrateOpened } from './crate-view';
import type { GearItem } from '../gear-types';

/** The right drawer: the one thing that was clicked. */
type Right =
  | { kind: 'anvil'; anvilId: string; start: AnvilStep; from: Opener | null }
  | { kind: 'buy'; from: Opener | null }
  | {
      kind: 'order';
      open: OrderOpen & { baseId?: string };
      /** The anvil whose wizard the order was opened from; Back leaves for it (null: the order leaves for the scene). */
      back: string | null;
      from: Opener | null;
    }
  | TrayCard;

/** The left drawer: a collection or an overview. */
type Left = { kind: 'bag' | 'floor' | 'plans' | 'board'; from: Opener | null };

/** The player's anvils and what they pass in. */
export interface ForgeCanvasProps {
  visit: ValleyVisit;
  creatures: readonly Creature[];
  trayInput: TrayInput;
  acorns: number;
  busy: boolean;
  error: string | null;
  actions: ForgeActions;
  commons?: CommonsActions | undefined;
  /** The card of a tapped tray creature has this button: the Paddock. */
  onOpenPaddock: () => void;
  onOpenMarket: (to: string | null) => void;
  start?: ForgeStart | undefined;
  /** An order wizard open at the start (the workbench shows each): an anvil, and a blueprint or an order. */
  orderStart?: { anvilId: string; baseId?: string; orderId?: string } | undefined;
  /** The blueprints the order wizard offers; null until the gear view has loaded. */
  blueprints: readonly BlueprintView[] | null;
  /** The bag (the Workshop draws it: its grid, filter, item card and dismantle flow). */
  bag: ComponentChildren;
  /** The open item card or dismantle flow (the Workshop builds it): a step of the bag's drawer or page, never a sheet over it. */
  card?: ForgeCard | null | undefined;
  /** The plans table's list (the Workshop draws it); `onOrder` opens the order wizard on a blueprint. */
  plans: (onOrder: (baseId: string, opener: HTMLElement) => void) => ComponentChildren;
  /** The bag has no room: its chest says so. */
  bagFull: boolean;
  /** Something in the bag needs a look (a dismantle result, a gear notice): the bag opens, and its chest says so. */
  bagAttention: boolean;
  /**
   * The bag's items and the viewer (VW07): on opening the Forge, the pieces the smiths sent home since the last look get a reveal.
   * Absent or null: no reveal.
   */
  homeItems?: readonly GearItem[] | null | undefined;
  viewerId?: string | undefined;
  /**
   * When `homeItems` was asked for (ms, the client's clock) and how to ask again. The Forge decides what came home only from a bag asked
   * for after it opened: an older one may predate the pieces the settle pass brought home, which would then count as seen.
   */
  homeLoadedAt?: number | undefined;
  reloadBag?: (() => void) | undefined;
  /** The door: back to the valley. */
  onLeave: () => void;
}

/** The anvil whose queue holds this order. */
function anvilOfOrder(visit: ValleyVisit, orderId: string): string | null {
  return visit.anvils.find((a) => a.orders.some((o) => o.id === orderId))?.id ?? null;
}

function startRight(props: ForgeCanvasProps): Right | null {
  const { visit, start, orderStart } = props;
  if (orderStart !== undefined) {
    return {
      kind: 'order',
      open:
        orderStart.orderId === undefined
          ? {
              kind: 'add',
              anvilId: orderStart.anvilId,
              opener: null,
              ...(orderStart.baseId === undefined ? {} : { baseId: orderStart.baseId }),
            }
          : { kind: 'edit', orderId: orderStart.orderId, opener: null },
      back: null,
      from: null,
    };
  }
  if (start?.picker !== undefined)
    return { kind: 'anvil', anvilId: start.picker, start: 'smith', from: null };
  if (start?.kit !== undefined)
    return { kind: 'anvil', anvilId: start.kit, start: 'kit', from: null };
  if (start?.floor !== undefined)
    return { kind: 'anvil', anvilId: start.floor, start: 'floor', from: null };
  if (start?.buy === true && visit.anvilPrices.next !== null) return { kind: 'buy', from: null };
  return null;
}

function startLeft(props: ForgeCanvasProps): Left | null {
  const { start } = props;
  if (start?.bag === true || (props.card !== null && props.card !== undefined))
    return { kind: 'bag', from: null };
  if (start?.commons !== undefined || start?.fire === true) return { kind: 'board', from: null };
  return null;
}

export function ForgeCanvas(props: ForgeCanvasProps) {
  const { visit, creatures, trayInput, acorns, busy, error, actions, commons, start } = props;
  const { right, left, openRight, openLeft, closeRight, closeLeft, closeTop, setRight } =
    usePlaceDrawers<Right, Left>(() => ({ right: startRight(props), left: startLeft(props) }));
  // The sealed crate being opened (V-FORGE-5): it rattles while the server is asked, then the reveal plays from the answer.
  const [run, setRun] = useState<CrateRun | null>(null);
  const [crateFailed, setCrateFailed] = useState<string | null>(null);
  // The pieces home since the last look (VW07): decided once, when the bag is first known, then the number just follows the bag.
  const [home, setHome] = useState<CrateOpened | null>(null);
  const looked = useRef(false);
  // Pieces the crate's reveal showed before that first look: they are seen, so the look leaves them out.
  const crateSeen = useRef(new Set<string>());
  const openedAt = useRef(Date.now());
  const storage = useRef(browserHomeStorage());
  const alive = useRef(true);
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    props.reloadBag?.();
  }, []);

  useEffect(() => {
    const items = props.homeItems;
    if (items === null || items === undefined || props.viewerId === undefined) return;
    // A bag asked for before the Forge opened may be stale: wait for the one the reload brings (no `homeLoadedAt`: take it as it is).
    if (props.homeLoadedAt !== undefined && props.homeLoadedAt < openedAt.current) return;
    // While the crate is being opened its pieces may already be in the bag: the first look waits for the crate's answer.
    if (!looked.current && run !== null && run.answer === null) return;
    const found = lookAtForge(items, storage.current, props.viewerId).filter(
      (item) => !crateSeen.current.has(item.id),
    );
    if (!looked.current) {
      looked.current = true;
      if (found.length > 0) setHome(homeAnswer(found));
    }
  }, [props.homeItems, props.homeLoadedAt, props.viewerId, run]);

  // A result waiting in the bag (a dismantle's pieces, a notice of changed gear): the bag opens on it.
  useEffect(() => {
    if (props.bagAttention && left === null) openLeft({ kind: 'bag', from: null });
  }, [props.bagAttention]);

  const steps = useForgeSteps({
    card: props.card,
    left: left?.kind ?? null,
    anvilOpen: right !== null,
    visit,
    startFire: start?.fire === true,
  });

  const creatureOf = (id: string | null): Creature | undefined =>
    id === null ? undefined : creatures.find((c) => c.id === id);

  const forgePost = cornerState(visit, 'forge', commons, creatures).post;
  const drop = useCanvasDrop({
    busy,
    onDrop: (creatureId, anvilId) => {
      const rule = placeDrop({
        place: 'forge',
        creatureId,
        target: anvilId,
        helperId: forgePost?.creatureId ?? null,
        seats: visit.anvils,
        swap: true,
      });
      if (rule.kind === 'none') {
        return dropOutcome('none', null, null, rule.reason === 'cancelled' ? 'Cancelled.' : '');
      }
      if (rule.kind === 'help') {
        return helperDrop('forge', creatureId, forgePost, commons)
          ? dropOutcome('valid', null, null, '')
          : dropOutcome('none', null, null, '');
      }
      void actions.post({ seatId: rule.seat, creatureId });
      return dropOutcome('valid', null, null, '');
    },
  });

  const owned = visit.anvils.length;
  const nextPrice = visit.anvilPrices.next;
  const slots = owned + (nextPrice === null ? 0 : 1);
  // The sealed crate takes its place on the floor only while it holds pieces (or is being opened): the short room centres what stands.
  const sealed = visit.forge.crate.count > 0 || run !== null;
  const drawInside = useMemo(
    () => interiorSceneDraw(owned, slots, visit.night, sealed),
    [owned, slots, visit.night, sealed],
  );
  const marketBuilt = visit.market?.open === true;
  const waiting = floorTotal(visit.anvils);

  const openCrate = (): void => {
    if (run !== null || busy) return;
    const { best, count } = visit.forge.crate;
    // The reveal has the whole scene: a drawer open beside it would show through.
    closeRight();
    closeLeft();
    setCrateFailed(null);
    setRun({ best, count, answer: null });
    const rattle = reduced ? 0 : RATTLE.length * RATTLE_LOOPS * RATTLE_STEP_MS;
    void Promise.all([
      // A call that throws is a crate that did not open (the first look waits on the answer, so it must come).
      actions.openCrate().catch(() => null),
      new Promise<void>((done) => setTimeout(done, rattle)),
    ]).then(([answer]) => {
      // What the player sees in the crate's reveal is seen, wherever the Forge is later opened.
      // Before the first look the mark must not move (it would skip pieces home that are older than the crate's): the look leaves these out.
      if (answer !== null && props.viewerId !== undefined) {
        if (looked.current) seenInCrate(answer.pieces, storage.current, props.viewerId);
        else for (const piece of answer.pieces) crateSeen.current.add(piece.item.id);
      }
      if (!alive.current) return;
      if (answer === null) setCrateFailed('The crate would not open. Try again.');
      setRun(answer === null ? null : { best, count, answer });
    });
  };

  // --- The drawers' panels ---

  const orderShell: OrderShell = ({ children, footer }) => (
    <PanelBody footer={footer}>{children}</PanelBody>
  );

  let rightPanel: CanvasPanel | null = null;
  if (right !== null) {
    const from = right.from;
    if (right.kind === 'anvil') {
      const anvil = visit.anvils.find((a) => a.id === right.anvilId);
      rightPanel = {
        title: anvil === undefined ? 'Anvil' : anvilName(visit, anvil),
        closeOnly: true,
        returnFocusTo: from,
        backLabel: 'to the forge',
        onClose: () => {
          closeRight();
        },
        children: (
          <ForgeAnvilPanel
            key={right.anvilId}
            visit={visit}
            anvilId={right.anvilId}
            creatures={creatures}
            acorns={acorns}
            busy={busy}
            error={error}
            actions={actions}
            start={right.start}
            onOrder={(open) => {
              setRight({ kind: 'order', open, back: right.anvilId, from });
            }}
            onOpenMarket={props.onOpenMarket}
            onClose={() => {
              closeRight();
            }}
          />
        ),
      };
    } else if (right.kind === 'buy') {
      rightPanel = {
        title: 'The forge',
        closeOnly: true,
        returnFocusTo: from,
        onClose: () => {
          closeRight();
        },
        children: (
          <ForgeBuyPanel
            visit={visit}
            acorns={acorns}
            busy={busy}
            error={error}
            actions={actions}
            onClose={() => {
              closeRight();
            }}
          />
        ),
      };
    } else if (right.kind === 'order') {
      const anvilId =
        right.open.kind === 'add' ? right.open.anvilId : anvilOfOrder(visit, right.open.orderId);
      const anvil = visit.anvils.find((a) => a.id === anvilId);
      const back = right.back;
      const leave = (): void => {
        setRight(back === null ? null : { kind: 'anvil', anvilId: back, start: 'hub', from });
      };
      rightPanel = {
        title: anvil === undefined ? 'Order' : anvilName(visit, anvil),
        closeOnly: true,
        // Back from the order's first step goes to the anvil it was opened from: that Back stays.
        keepBack: back !== null,
        returnFocusTo: from,
        onClose: leave,
        children: (
          <OrderEditor
            key={right.open.kind === 'add' ? right.open.anvilId : right.open.orderId}
            open={right.open}
            visit={visit}
            blueprints={props.blueprints}
            busy={busy}
            error={error}
            onOrder={actions.order}
            onClose={leave}
            shell={orderShell}
          />
        ),
      };
    }
  }

  let leftPanel: CanvasPanel | null = null;
  if (left !== null) {
    const base = {
      returnFocusTo: left.from,
      onClose: () => {
        closeLeft();
      },
    };
    if (left.kind === 'bag') {
      leftPanel = {
        ...base,
        title: 'Bag',
        ...steps.hold('bag', <PanelBody>{props.bag}</PanelBody>),
      };
    } else if (left.kind === 'plans') {
      leftPanel = {
        ...base,
        title: 'Plans',
        children: (
          <PanelBody>
            {props.plans((baseId, opener) => {
              const room =
                visit.anvils.find((a) => a.orders.length < visit.forge.queueMax) ?? visit.anvils[0];
              if (room === undefined) return;
              setRight({
                kind: 'order',
                open: { kind: 'add', anvilId: room.id, baseId, opener },
                back: null,
                from: openerOf(opener),
              });
            })}
          </PanelBody>
        ),
      };
    } else if (left.kind === 'floor') {
      leftPanel = {
        ...base,
        title: 'Floor',
        children: (
          <PanelBody>
            {visit.anvils.length === 0 ? (
              <p class="muted">Buy an anvil, and what it makes waits here.</p>
            ) : (
              <ul class="fg-orders" aria-label="The floors">
                {visit.anvils.map((anvil) => (
                  <li key={anvil.id}>
                    <button
                      type="button"
                      class="sp-line sp-pack"
                      aria-label={`${anvilName(visit, anvil)}: ${floorLine(anvil)}. Show the floor and what this anvil brings`}
                      onClick={(event) => {
                        setRight({
                          kind: 'anvil',
                          anvilId: anvil.id,
                          start: 'floor',
                          from: openerOf(event.currentTarget),
                        });
                      }}
                    >
                      <Bar
                        value={anvil.floor.count}
                        max={anvil.floor.cap}
                        label={anvilName(visit, anvil)}
                        class="sp-bar"
                      />
                      <span class="sp-pack-text">
                        {anvilName(visit, anvil)}: {floorLine(anvil)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </PanelBody>
        ),
      };
    } else {
      leftPanel = {
        ...base,
        title: 'Project board',
        ...steps.hold(
          'board',
          <ProjectBoardBody
            place="forge"
            visit={visit}
            creatures={creatures}
            acorns={acorns}
            busy={busy}
            commons={commons}
            intro={<CommonsFire visit={visit} onOpen={steps.openFire} />}
            dropId={communalDrop('forge')}
            over={drop.over === communalDrop('forge')}
            start={start?.commons}
          />,
        ),
        // The board's head is the title and the X whether it shows the list or a step (the step has its own Back).
        closeOnly: true,
      };
    }
  }

  // A step that opens beside its list (the `beside` look, a wide window) takes the right drawer while no anvil holds it.
  rightPanel ??= steps.side;

  // --- The scene ---

  // A tapped tray creature's card takes the right drawer (its step, with Back); an anvil, the buy step or an order takes it from the card.
  if (right?.kind === 'creature') {
    const tapped = creatureOf(right.creatureId);
    if (tapped !== undefined) {
      rightPanel = trayCardPanel({
        creature: tapped,
        input: trayInput,
        tagState: NO_TAG_STATE,
        backLabel: 'to the forge',
        from: right.from,
        onClose: closeRight,
        onPaddock: props.onOpenPaddock,
      });
    }
  }

  const open: InsideOpen = {
    anvilId:
      right?.kind === 'anvil'
        ? right.anvilId
        : right?.kind === 'order'
          ? right.open.kind === 'add'
            ? right.open.anvilId
            : anvilOfOrder(visit, right.open.orderId)
          : null,
    buy: right?.kind === 'buy',
    left: left?.kind ?? null,
  };

  const scene = (
    <SceneFrame
      key="inside"
      id="forge"
      label="Forge, inside"
      draw={drawInside}
      onLeave={closeTop}
      scaleFor={interiorScale}
    >
      {(g) => (
        <ForgeInside
          g={g}
          visit={visit}
          creatureOf={creatureOf}
          busy={busy}
          marketBuilt={marketBuilt}
          slots={slots}
          waiting={waiting}
          bagFull={props.bagFull}
          bagAttention={props.bagAttention}
          open={open}
          overSeat={drop.over}
          crate={visit.forge.crate}
          crateRun={run}
          crateFailed={crateFailed}
          onCrate={openCrate}
          onCrateDone={() => {
            setRun(null);
          }}
          home={home}
          onHomeDone={() => {
            setHome(null);
          }}
          onAnvil={(anvilId, hasSmith, opener) => {
            openRight({
              kind: 'anvil',
              anvilId,
              start: hasSmith ? 'hub' : 'smith',
              from: opener,
            });
          }}
          onBuy={(opener) => {
            openRight({ kind: 'buy', from: opener });
          }}
          onLeft={(kind, opener) => {
            openLeft({ kind, from: opener });
          }}
          onOut={props.onLeave}
        />
      )}
    </SceneFrame>
  );

  return (
    <div class="pc-host" {...drop.host}>
      <PlaceCanvas
        label="Forge"
        scene={scene}
        left={leftPanel}
        right={rightPanel}
        // The server's last answer, in the flow under the scene while no drawer is open to show it (a drawer shows it in itself).
        error={right === null && left === null ? error : null}
        below={
          <>
            <div class="fc-shelf">
              <Shelf visit={visit} />
            </div>
            <CanvasTray
              creatures={creatures}
              input={trayInput}
              label="Creatures to post"
              filterBusy
              tapLabel="Opens its card."
              drag={drop.drag}
              onPick={(id) => {
                openRight({ kind: 'creature', creatureId: id, from: null });
              }}
            />
          </>
        }
      />
    </div>
  );
}
