/**
 * The Cave as a place (`docs/design/dungeon-canvas.md`; `ux-patterns.md`, "A place is a canvas"), behind the valley AND combat v2 (`flag.ts`).
 * Today's map is the scene (`CaveScene`), a now line is its caption, the creature tray sits under it before a run, a left drawer holds
 * the Pack, the Route and the fight Log, and a right drawer holds the one thing tapped (a room, the cave mouth, a creature, a
 * mystery room, the camp, the way down, the result). Drawers lie over the scene on a wide window and are full pages on a phone
 * (`PlaceCanvas`). A room's fight takes the scene over (`CavePlayback`) and nothing of its answer shows until it has played (`hold.ts`).
 *
 * The screen above (`Dungeon.tsx`) owns the data and every act that goes to the server; this component draws, opens and asks.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Creature } from '../api';
import { creatureName } from '../game';
import { useServerNow } from '../hooks';
import { placeTotal } from '../dungeon-playback';
import { placedCount, type Slots } from '../dungeon-team';
import { blockedText, isRetryOffer } from '../dungeon-text';
import type {
  DungeonAct,
  DungeonPreview,
  DungeonRunCreature,
  DungeonRunSummary,
  DungeonToday,
} from '../dungeon-types';
import type { TeamConfigure } from '../TeamCreaturePage';
import { NowText, type ScenePlate } from '../raid-canvas/RaidScene';
import { PlaceCanvas, openerOf, type CanvasPanel, type Opener } from '../valley/PlaceCanvas';
import { CanvasTray, FoldedTray, useCanvasDrop, type TrayMark } from '../valley/Tray';
import { usePlaceDrawers } from '../valley/use-place-drawers';
import type { TrayInput } from '../valley/tray-state';
import { kitsOf } from '../reaction-partner-kits';
import { useReactionPartners } from '../use-reaction-partners';
import { useDungeonSetup } from '../use-dungeon-setup';
import { FIGHT_SCALE, type FightScale } from '../raid-canvas/fit';
import { CavePlayback } from './CavePlayback';
import { CaveScene, type CaveMouth, type SceneCreature } from './CaveScene';
import { shownRun, type CaveView } from './hold';
import { nowLine, opensIn, playingRoom, type NowLine, type PlayingRoom } from './now-line';
import {
  LeftPanelBody,
  RightPanelBody,
  leftTitle,
  rightTitle,
  type PanelCtx,
  type SetupModel,
} from './panels';
import { sceneCreatureOf, sceneMapOf } from './scene-model';
import { CAVE_TRAY_FOLD, TRAY_GIVE, useTrayOpen, type TrayFold } from './tray-fold';
import {
  MOUTH_SEAT,
  TRAY_SEAT,
  autoKey,
  autoPanel,
  nowTapPanel,
  resolveCaveDrop,
  seatSlot,
  seatTarget,
  type LeftPanel,
  type RightPanel,
} from './taps';

export interface CaveCanvasProps {
  today: DungeonToday;
  offset: number;
  /** What the canvas may show: while a fight plays it carries the run as it was BEFORE the room (`hold.ts`). */
  view: CaveView;
  creatures: readonly Creature[];
  busy: boolean;
  error: string | null;
  bait: number;
  /** The server refuses treats with the valley's systems on (`treats_off`): the treat boxes are not offered. */
  treatsOff: boolean;
  draft: Slots | null;
  onDraftChange: (slots: Slots) => void;
  saveDraft?: ((team: Slots) => Promise<unknown>) | undefined;
  loadPreview?: ((depth: number) => Promise<DungeonPreview>) | undefined;
  initialDepth?: number | undefined;
  onEnter: (slots: Slots, treats: ReadonlySet<string>, depth?: number) => void;
  onAct: (act: DungeonAct) => void;
  /** The fight of an open run has played out. */
  onFightDone: () => void;
  /** A watched run has played out. */
  onPlaybackDone: () => void;
  onWatch: (run: DungeonRunSummary) => void;
  onRetry: () => void;
  onSeeLast: () => void;
  configure?: TeamConfigure | undefined;
  trayInput: TrayInput;
  /** The tray before a run folds to a handle where the map does not fit (`tray-fold.ts`); default the taste switch. */
  trayFold?: TrayFold | undefined;
  /** Starts with these drawers open (the workbench shows each). */
  start?: { right?: RightPanel; left?: LeftPanel; closed?: true; touch?: string } | undefined;
  /** How big the fight is drawn (RC04, `raid-canvas/fit.ts`); default the switch `FIGHT_SCALE`. */
  fightScale?: FightScale | undefined;
}

/** The mark of a tray creature: the tray's own check when it is on the team, else none. */
function trayMark(c: Creature, onTeam: boolean): TrayMark {
  const base = `${creatureName(c)}, level ${String(c.level)}.`;
  return onTeam
    ? { state: 'board', label: `${base} On the team. Opens it.` }
    : { state: 'free', label: `${base} Opens it. Drag it to the cave mouth.` };
}

export function CaveCanvas(props: CaveCanvasProps) {
  const { today, view, creatures, busy } = props;
  const fightScale = props.fightScale ?? FIGHT_SCALE;
  const setupState = useDungeonSetup({
    today,
    creatures,
    draft: props.draft,
    onDraftChange: props.onDraftChange,
    saveDraft: props.saveDraft,
    loadPreview: props.loadPreview,
    initialDepth: props.initialDepth,
  });
  const [treats, setTreats] = useState<ReadonlySet<string>>(new Set());
  const run = shownRun(view);
  const scene = sceneMapOf(view, setupState.shownToday);
  const blocked =
    blockedText(today) ??
    (creatures.length < 3 ? blockedText({ blocked: 'need_creatures', canRun: false }) : null);
  const isSetup = view.kind === 'setup';
  // The Cave is closed for today when the run is used (not when the team is too small: that is a different thing to fix).
  const closed =
    isSetup && blocked !== null && today.blocked !== 'need_creatures' && creatures.length >= 3;
  const serverNow = useServerNow(props.offset, closed);
  const retry = isRetryOffer(today);
  const auto = { view, blocked: isSetup && blocked !== null, retry };

  const drawers = usePlaceDrawers<
    { panel: RightPanel; from: Opener | null },
    { panel: LeftPanel; from: Opener | null }
  >(() => {
    if (props.start?.closed === true) return {};
    const first = props.start?.right ?? autoPanel(auto);
    return {
      right: first === null ? null : { panel: first, from: null },
      left: props.start?.left === undefined ? null : { panel: props.start.left, from: null },
    };
  });
  const { right, left, setRight, setLeft } = drawers;
  const trayState = useTrayOpen(right !== null || left !== null);
  const [hint, setHint] = useState<string | null>(null);
  const [announcement, announce] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [playing, setPlaying] = useState<PlayingRoom | null>(null);
  // The tray under the scene: folded to a handle where the map needs the room (taste switch `b`), opened over the scene by a tap.
  const variant = props.trayFold ?? CAVE_TRAY_FOLD;
  const [needFold, setNeedFold] = useState(false);
  const folded = variant === 'b' && needFold;

  // What stands open by itself follows the screen: a choice the run waits on, the result, the reason of a blocked day.
  const key = autoKey(auto);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const next = autoPanel(auto);
    setRight(next === null ? null : { panel: next, from: null });
  }, [key]);
  // A fight (or a watched run) takes the scene: no drawer stands over it, and the log of the last one is gone.
  const fighting = view.kind === 'fight' || view.kind === 'playback';
  useEffect(() => {
    if (!fighting) {
      setLog([]);
      setPlaying(null);
      return;
    }
    setRight(null);
    setLeft(null);
  }, [fighting]);

  const setup: SetupModel = {
    slots: setupState.slots,
    change: setupState.change,
    own: setupState.own,
    pickDepth: setupState.pickDepth,
    depth: setupState.depth,
    setPick: setupState.setPick,
    previewStatus: setupState.previewStatus,
    shownToday: setupState.shownToday,
    treats,
    setTreat: (id, on) => {
      setTreats((now) => {
        const next = new Set(now);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      });
    },
    complete: setupState.slots.every((s) => s !== null),
    enter: () => {
      // The run deletes the draft on the server, so a save still waiting is not sent.
      setupState.saver.cancel();
      const going = new Set([...treats].filter((id) => setupState.slots.includes(id)));
      const { pickDepth, depth, own } = setupState;
      if (pickDepth && depth < own) props.onEnter(setupState.slots, going, depth);
      else props.onEnter(setupState.slots, going);
    },
  };

  const closeRight = drawers.closeRight;
  const openRight = (panel: RightPanel, from: Opener | null): void => {
    drawers.openRight({ panel, from });
  };
  const openLeft = (panel: LeftPanel, from: Opener | null): void => {
    setLeft(left?.panel === panel ? null : { panel, from });
  };

  const ctx: PanelCtx = {
    today,
    offset: props.offset,
    view,
    run,
    scene,
    creatures,
    configure: props.configure,
    busy,
    error: props.error,
    bait: props.bait,
    treatsOff: props.treatsOff,
    setup: isSetup ? setup : null,
    blocked,
    closed,
    log,
    onAct: props.onAct,
    onWatch: props.onWatch,
    onRetry: props.onRetry,
    onSeeLast: props.onSeeLast,
    closeRight,
    closeLeft: drawers.closeLeft,
    openRight: (panel) => {
      openRight(panel, null);
    },
  };

  // --- The now line ---
  const firstRoom =
    view.kind === 'fight' || view.kind === 'playback' ? view.input.rooms[0] : undefined;
  const now: NowLine =
    view.kind === 'setup'
      ? nowLine({
          screen: 'setup',
          blocked: closed ? 'closed' : blocked !== null ? 'need_creatures' : null,
          placed: placedCount(setupState.slots),
          ...(closed ? { opensIn: opensIn(today.resetsAt - serverNow) } : {}),
        })
      : view.kind === 'results'
        ? nowLine({ screen: 'results' })
        : fighting
          ? nowLine({
              screen: 'playing',
              room:
                playing ??
                (firstRoom === undefined
                  ? null
                  : playingRoom(firstRoom, placeTotal(view.input, firstRoom))),
            })
          : run === null
            ? nowLine({ screen: 'results' })
            : nowLine({ screen: 'run', state: run });
  const onNow = (button: HTMLElement): void => {
    const panel = nowTapPanel(now.tap, run);
    if (panel !== null) openRight(panel, openerOf(button));
  };

  // --- The team at the cave mouth, and the hand that moves creatures ---
  const nameOf = (id: string): string => {
    const c = creatures.find((x) => x.id === id);
    return c === undefined ? 'Creature' : creatureName(c);
  };
  const sceneCreatureOfOwned = (id: string | null): SceneCreature | null => {
    const c = id === null ? undefined : creatures.find((x) => x.id === id);
    return c === undefined
      ? null
      : {
          id: c.id,
          name: creatureName(c),
          level: c.level,
          speciesId: c.species,
          shiny: c.shiny,
        };
  };
  const canMove = isSetup && blocked === null && !busy;
  const hand = useCanvasDrop({
    busy: !canMove,
    locate: (p) => {
      if (typeof document === 'undefined') return null;
      const el = document.elementFromPoint(p.x, p.y);
      if (el === null) return null;
      if (el.closest('[data-drop-id]')?.getAttribute('data-drop-id') === TRAY_SEAT)
        return TRAY_SEAT;
      const place = el.closest('.cave-mouth [data-slot]');
      if (place !== null) return `slot-${place.getAttribute('data-slot') ?? ''}`;
      return el.closest('[data-drop-id="cave-mouth"]') === null ? null : MOUTH_SEAT;
    },
    onDrop: (creatureId, seat) => {
      const result = resolveCaveDrop(setupState.slots, creatureId, seatTarget(seat), nameOf, busy);
      setHint(result.outcome.hint);
      announce(result.outcome.announce);
      // The creature is placed: the tray folds away again.
      trayState.close();
      if (result.outcome.status === 'valid') setupState.change(result.slots);
      return result.outcome;
    },
  });
  const dragDrop = hand.drag;
  const dragging = dragDrop.drag?.creatureId ?? null;
  const overSlot = hand.over === null ? null : seatSlot(hand.over);

  // The reaction partners of a creature touched (the pointer over it, the keyboard on it, its drawer open): the kit of each of your
  // creatures is what the state already carries (saved Knack, slotted talents, worn gear), the team and the tray alike.
  const kits = useMemo(() => kitsOf(creatures, []), [creatures]);
  const partners = useReactionPartners({
    kits,
    pinned:
      right?.panel.kind === 'mine' || right?.panel.kind === 'page' ? right.panel.creatureId : null,
    off: dragging !== null || fighting,
    initial: props.start?.touch ?? null,
  });
  const partner = { paint: partners.paint, touch: partners.touch };

  // The run's creatures carry no Shiny mark of their own: it is read off the creature the player owns.
  const ofRun = (c: DungeonRunCreature): SceneCreature => ({
    ...sceneCreatureOf(c),
    shiny: creatures.find((x) => x.id === c.id)?.shiny === true,
  });
  const mouth: CaveMouth | null = closed
    ? {
        mode: 'closed',
        slots: [],
        dragging: false,
        over: false,
        overSlot: null,
        drag: null,
        disabled: true,
        onCreature: () => undefined,
        onEnter: (button) => {
          openRight({ kind: 'blocked' }, openerOf(button));
        },
        enterOpen: right?.panel.kind === 'blocked',
      }
    : isSetup && blocked === null
      ? {
          mode: 'setup',
          slots: setupState.slots.map(sceneCreatureOfOwned),
          dragging: dragging !== null,
          over: hand.over === MOUTH_SEAT,
          overSlot,
          drag: dragDrop,
          disabled: busy,
          onCreature: (id, button) => {
            openRight({ kind: 'mine', creatureId: id }, openerOf(button));
          },
          onEnter: (button) => {
            openRight({ kind: 'enter' }, openerOf(button));
          },
          enterOpen: right?.panel.kind === 'enter',
        }
      : view.kind === 'run' && run !== null && run.status === 'active' && run.at === null
        ? {
            mode: 'entrance',
            slots: run.team.map(ofRun),
            dragging: false,
            over: false,
            overSlot: null,
            drag: null,
            disabled: false,
            onCreature: (id, button) => {
              openRight({ kind: 'mine', creatureId: id }, openerOf(button));
            },
            onEnter: null,
            enterOpen: false,
          }
        : null;
  const team: readonly SceneCreature[] | null =
    run !== null && run.status === 'active' && run.at !== null ? run.team.map(ofRun) : null;

  // --- Drawers ---
  const rightPanel: CanvasPanel | null =
    right === null
      ? null
      : {
          title: rightTitle(ctx, right.panel),
          children: <RightPanelBody ctx={ctx} panel={right.panel} />,
          onClose: closeRight,
          closeOnly: true,
          returnFocusTo: right.from,
          backLabel: 'to the cave',
        };
  const leftPanel: CanvasPanel | null =
    left === null
      ? null
      : {
          title: leftTitle(left.panel),
          children: <LeftPanelBody ctx={ctx} panel={left.panel} />,
          onClose: drawers.closeLeft,
          closeOnly: true,
          returnFocusTo: left.from,
          backLabel: 'to the cave',
        };
  const plate = (id: LeftPanel, label: string): ScenePlate => ({
    id,
    label,
    open: left?.panel === id,
    onOpen: (b) => {
      openLeft(id, openerOf(b));
    },
  });
  const plates: ScenePlate[] = [
    ...(run === null || fighting ? [] : [plate('pack', 'Pack')]),
    ...(scene.run === null || fighting ? [] : [plate('route', 'Route')]),
    ...(fighting ? [plate('log', 'Log')] : []),
  ];

  // --- The fight on the scene ---
  const stage: ComponentChildren =
    view.kind === 'fight' ? (
      <CavePlayback
        key="fight"
        input={view.input}
        onDone={props.onFightDone}
        onRoom={setPlaying}
        onLog={setLog}
        fightScale={fightScale}
      />
    ) : view.kind === 'playback' ? (
      <CavePlayback
        key="watch"
        input={view.input}
        onDone={props.onPlaybackDone}
        onRoom={setPlaying}
        onLog={setLog}
        fightScale={fightScale}
      />
    ) : undefined;

  // --- The strip under the scene: the creature tray, before a run ---
  const onTeam = new Set(setupState.slots.filter((s): s is string => s !== null));
  const hasTray = isSetup && blocked === null && creatures.length > 0;
  const tray: ComponentChildren = hasTray ? (
    <div class="rc-tray cave-tray">
      <CanvasTray
        creatures={creatures}
        input={props.trayInput}
        label="Your creatures. Drag one to the cave mouth to add it, or onto this tray to take it off the team."
        dropId={TRAY_SEAT}
        drag={dragDrop}
        oneRow
        partner={partner}
        marks={(c) => trayMark(c, onTeam.has(c.id))}
        live={folded ? undefined : announcement}
        onPick={(id) => {
          const el = document.querySelector<HTMLElement>(`.cave-tray [data-creature="${id}"]`);
          openRight({ kind: 'mine', creatureId: id }, el === null ? null : openerOf(el));
        }}
      />
    </div>
  ) : null;
  const below: ComponentChildren =
    hasTray && folded ? (
      <FoldedTray
        label="Your creatures"
        open={trayState.open}
        onToggle={trayState.setOpen}
        live={announcement}
      >
        {tray}
      </FoldedTray>
    ) : (
      tray
    );

  return (
    <div class="pc-host" {...hand.host}>
      <PlaceCanvas
        label="Cave"
        caption={
          <div class="rc-now" data-now={now.id}>
            <NowText now={now} onNow={onNow} />
          </div>
        }
        left={leftPanel}
        right={rightPanel}
        scene={
          <CaveScene
            state={
              closed
                ? 'closed'
                : isSetup
                  ? 'setup'
                  : fighting
                    ? 'playing'
                    : view.kind === 'results'
                      ? 'over'
                      : 'run'
            }
            plates={plates}
            map={scene.map}
            undercroft={scene.undercroft}
            depth={scene.depth}
            landmark={scene.landmark}
            run={scene.run}
            openId={right?.panel.kind === 'room' ? right.panel.id : null}
            onRoom={(id, button) => {
              openRight({ kind: 'room', id }, openerOf(button));
            }}
            team={team}
            onTeamCreature={(id, button) => {
              openRight({ kind: 'mine', creatureId: id }, openerOf(button));
            }}
            mouth={mouth}
            partner={partner}
            stage={stage}
            fightScale={fightScale}
            hint={hint ?? (right === null ? props.error : null)}
            trayFold={
              hasTray && variant === 'b'
                ? { variant, give: folded ? TRAY_GIVE : 0, onNeed: setNeedFold }
                : undefined
            }
          />
        }
        below={below}
      />
    </div>
  );
}
