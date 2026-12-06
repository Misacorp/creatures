/**
 * The Cave canvas's scene (`docs/design/dungeon-canvas.md`; concept C, "the map is the scene"): today's map drawn as the scene itself, every
 * room a button with a name plate under it, the run so far lit, the team standing on the room it is in with one gold plate. Before a run
 * the team stands at the cave mouth (a stand-in arch) with an "Enter" plate. The frame is the raid scene's (`SceneTop`: plates for the
 * left drawer, the now line is the canvas's caption). A room's fight takes the place of the map (`stage`), as a stage takes the raid's arena.
 *
 * The map keeps its proportions and is as big as the box allows, and a place never scrolls: the layout is chosen to fit (`map-layout.ts`):
 * seven rows down, the same tighter, or in a short landscape window (the pop-out) turned across, the arch at the left and the floor boss
 * at the right. When even that would be too small to read (the Undercroft's many floors) it keeps a readable size and the box is dragged
 * (up and down, or sideways when it runs across; `useDragScroll`, a finger scrolls it natively, `PanHint` says so), opening on the team
 * (`map-size.ts`). The cave's rock is one class, `cave-rock`, so the art swaps in later.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { stackLayout, type MapRun } from '../dungeon-map';
import type { DungeonMapNode, DungeonMapView } from '../dungeon-types';
import { DungeonMap } from '../DungeonMap';
import { usePrefersReducedMotion } from '../hooks';
import { elementName } from '../game';
import { partnerWords } from '../reaction-partners';
import { CreatureFigure } from '../ui/CreatureFigure';
import { partnerTouchProps } from '../ui/partner-touch';
import { partnerClasses } from '../ui/slot-cue';
import type { TrayPartner } from '../valley/Tray';
import { Sprite } from '../sprites/Sprite';
import { Nameplate } from '../ui/Nameplate';
import { PanHint } from '../ui/PanHint';
import { percent } from '../progress-math';
import { useDragScroll } from '../ui/use-drag-scroll';
import { useWide } from '../ui/wide-layout';
import type { TrayDrag } from '../valley/Tray';
import { cssVars } from '../css-vars';
import { PlaceCanvas } from '../valley/PlaceCanvas';
import { NowText, SceneTop, type ScenePlate } from '../raid-canvas/RaidScene';
import { dropClass, dropProps } from '../ui/drop-props';
import type { FightScale } from '../raid-canvas/fit';
import { caveSize, caveSprite, caveVars } from './cave-art';
import { needsFold, type TrayFold } from './tray-fold';
import { PLATE_ROOM, SHEET_TOP, mapSize, startOffset, type MapSize } from './map-size';
import {
  optionsFor,
  platedRooms,
  runKey,
  mouthScaleOf,
  orientationOf,
  planCave,
  sizeOptions,
  type CaveLayout,
} from './map-layout';

/** A creature as the scene draws it: a sprite with its name, level and (in a run) its HP. */
export interface SceneCreature {
  id: string;
  name: string;
  level: number;
  speciesId: string;
  /** Drawn in its Shiny colours. */
  shiny?: boolean;
  hp?: { current: number; max: number };
}

/** The cave mouth before the first room: setup (three places, draggable, with Enter) or a run that has not gone in yet. */
export interface CaveMouth {
  /** `setup`: the team is being picked. `entrance`: the run's team stands outside the first room. `closed`: no run today, the mouth is barred. */
  mode: 'setup' | 'entrance' | 'closed';
  /** Setup: the three places left to right (null: empty). Entrance: the team. */
  slots: readonly (SceneCreature | null)[];
  /** A hand carries a creature: the mouth is a place to drop it. */
  dragging: boolean;
  /** The creature carried is over the mouth. */
  over: boolean;
  /** The place under the carried creature, when it is over one. */
  overSlot: number | null;
  drag: TrayDrag | null;
  disabled: boolean;
  onCreature: (id: string, button: HTMLElement) => void;
  /** Setup: the Enter plate and arch (opens the depth, treats and Enter). */
  onEnter: ((button: HTMLElement) => void) | null;
  enterOpen: boolean;
}

export interface CaveSceneProps {
  /** `setup`, `run`, `playing` or `over`: a hook for the scene's look and for tests. */
  state: string;
  plates: readonly ScenePlate[];
  /** The day's map, or null when the server sent none. */
  map: DungeonMapView | null;
  undercroft: readonly DungeonMapView[];
  depth: number;
  landmark: boolean;
  /** The run on the map: lit rooms, the room it stands in. Null: the preview before a run. */
  run: MapRun | null;
  openId: string | null;
  onRoom: (nodeId: string, button: HTMLElement) => void;
  /** The team standing on the room the run is in (null: not on the map). */
  team: readonly SceneCreature[] | null;
  onTeamCreature: (id: string, button: HTMLElement) => void;
  mouth: CaveMouth | null;
  /** The reaction-partner highlight on the standers (the mouth's and the map's): what each is drawn with and where touch is reported. */
  partner?: TrayPartner | undefined;
  /** A room's fight takes the place of the map. */
  stage?: ComponentChildren;
  /** How big the fight is drawn (RC04); the fight stands in the middle with B and C. */
  fightScale?: FightScale | undefined;
  hint?: string | null;
  /**
   * The creature tray under the scene may fold (`tray-fold.ts`): `give` is what it has given the scene so far (0 while open), and the scene
   * says whether the map needs the room (`onNeed`).
   */
  trayFold?: { variant: TrayFold; give: number; onNeed: (need: boolean) => void } | undefined;
}

/** A creature standing in the scene: its sprite, with a thin HP bar under it when it has any. */
function Figure({
  c,
  scale,
  partner,
}: {
  c: SceneCreature;
  scale: number;
  partner?: TrayPartner | undefined;
}) {
  const out = c.hp !== undefined && c.hp.current <= 0;
  const paint = partner?.paint(c.id);
  const cue = paint?.partner;
  const classes = ['cave-fig'];
  if (out) classes.push('ko');
  if (cue !== undefined) classes.push(...partnerClasses(cue));
  if (paint?.dim === true) classes.push('partner-dim');
  return (
    <span class={classes.join(' ')}>
      <CreatureFigure
        creature={{ species: c.speciesId, shiny: c.shiny === true }}
        scale={scale}
        shadow
      />
      {c.hp !== undefined && (
        // The creature tiles' own HP bar (`slot-hp-bar`, as the run and camp tiles draw it): the one HP look for a creature. A figure is
        // small, so the bar stands alone; the name button's label has the numbers.
        <span
          class={`slot-hp cave-fig-hp${out || c.hp.current / Math.max(1, c.hp.max) < 0.35 ? ' low' : ''}`}
        >
          <span class="slot-hp-bar" aria-hidden="true">
            <span
              ref={cssVars({
                '--pct': `${String(percent(Math.min(1, c.hp.current / Math.max(1, c.hp.max)), 1))}%`,
              })}
            />
          </span>
        </span>
      )}
    </span>
  );
}

/** What a creature button says: text only (a reaction partner says so). */
const figureLabel = (c: SceneCreature, partner?: TrayPartner): string => {
  const cue = partner?.paint(c.id)?.partner;
  return `${c.name}, level ${String(c.level)}${
    c.hp === undefined
      ? ''
      : c.hp.current <= 0
        ? ', knocked out'
        : `, ${String(c.hp.current)} / ${String(c.hp.max)} HP`
  }. Opens it.${cue === undefined ? '' : ` ${partnerWords(cue, elementName)}`}`;
};

/** The team on the room it stands in: a button per creature, one gold plate for all. */
function TeamOnMap({
  team,
  onCreature,
  partner,
}: {
  team: readonly SceneCreature[];
  onCreature: (id: string, button: HTMLElement) => void;
  partner?: TrayPartner | undefined;
}) {
  return (
    <span class="cave-team" role="group" aria-label="Your team, standing here">
      {team.map((c) => (
        <button
          key={c.id}
          type="button"
          class="cave-creature vy-stand-btn"
          aria-label={figureLabel(c, partner)}
          {...partnerTouchProps(partner?.touch, c.id)}
          onClick={(event) => {
            onCreature(c.id, event.currentTarget);
          }}
        >
          <Figure c={c} scale={2} partner={partner} />
        </button>
      ))}
      <span class="dmap-plate cave-team-plate" aria-hidden="true">
        <Nameplate size="sm" tone="gold">
          Your team
        </Nameplate>
      </span>
    </span>
  );
}

/**
 * The cave mouth (the art's variant C) with the team standing on its ground strip, feet on row 41, and the Enter plate under row 44.
 * The picture is drawn at a whole-number scale; the art's anchors (opening x 15 to 49, strip rows 38 to 43) are the stylesheet's.
 */
function Mouth({
  mouth,
  scale,
  partner,
}: {
  mouth: CaveMouth;
  scale: number;
  partner?: TrayPartner | undefined;
}) {
  const setup = mouth.mode === 'setup';
  const size = caveSize('cave-mouth');
  if (mouth.mode === 'closed') {
    // Closed for today: the same arch, barred with slats (the game's closed look, as the Fairground's shuttered stall), and "Closed" where
    // Enter would be: a plate that opens the reason. Nothing to drop.
    return (
      <div
        class="cave-mouth cave-mouth-closed"
        data-mode="closed"
        ref={cssVars({
          '--mouth-w': `${String(size.width * scale)}px`,
          '--mouth-h': `${String(size.height * scale)}px`,
          '--mouth-s': String(scale),
        })}
      >
        <span class="cave-mouth-art" aria-hidden="true">
          <Sprite sprite={caveSprite('cave-mouth')} scale={scale} />
        </span>
        <span class="cave-bars" aria-hidden="true" />
        <button
          type="button"
          class="cave-enter tap-44"
          aria-expanded={mouth.enterOpen}
          aria-label="The cave mouth, barred until the day resets. Opens why."
          onClick={(event) => {
            mouth.onEnter?.(event.currentTarget);
          }}
        >
          <Nameplate size="md" tone="bone">
            Closed
          </Nameplate>
        </button>
      </div>
    );
  }
  return (
    <div
      {...dropProps(mouth.over, 'cave-mouth', 'cave-mouth')}
      data-mode={mouth.mode}
      ref={cssVars({
        '--mouth-w': `${String(size.width * scale)}px`,
        '--mouth-h': `${String(size.height * scale)}px`,
        '--mouth-s': String(scale),
      })}
    >
      <span class="cave-mouth-art" aria-hidden="true">
        <Sprite sprite={caveSprite('cave-mouth')} scale={scale} />
      </span>
      <ul class="cave-places" aria-label="Your team, left to right">
        {mouth.slots.map((c, i) => (
          <li
            key={c === null ? `empty-${String(i)}` : c.id}
            class={dropClass(mouth.overSlot === i, 'cave-place')}
            data-slot={String(i)}
          >
            {c === null ? (
              <span class="cave-empty" aria-hidden="true" />
            ) : scale < 2 ? (
              // Half size (the compact layouts): a figure is 16 px, too small to be a tap of its own, so it is only drawn; the tray and the
              // Pack open the creature, and the Enter plate is the arch's one target.
              <span class="cave-creature" aria-hidden="true">
                <Figure c={c} scale={scale} partner={partner} />
              </span>
            ) : (
              <button
                type="button"
                class="cave-creature vy-stand-btn tap-44"
                data-creature={c.id}
                aria-label={figureLabel(c, partner)}
                {...partnerTouchProps(partner?.touch, c.id)}
                disabled={mouth.disabled && setup}
                onClick={(event) => {
                  if (mouth.drag?.consumeClick() === true) {
                    event.preventDefault();
                    return;
                  }
                  mouth.onCreature(c.id, event.currentTarget);
                }}
                {...(mouth.drag === null || !setup
                  ? {}
                  : {
                      onPointerDown: (event: PointerEvent) => {
                        mouth.drag?.startDrag(c.id, event);
                      },
                    })}
              >
                <Figure c={c} scale={scale} partner={partner} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {setup && mouth.onEnter !== null ? (
        <button
          type="button"
          class="cave-enter tap-44"
          aria-expanded={mouth.enterOpen}
          aria-label="The cave mouth. Opens the depth, the treats and Enter."
          onClick={(event) => {
            mouth.onEnter?.(event.currentTarget);
          }}
        >
          <Nameplate size="md" tone="gold">
            Enter
          </Nameplate>
        </button>
      ) : (
        <span class="cave-enter cave-enter-still" aria-hidden="true">
          {!setup && (
            <Nameplate size="sm" tone="gold">
              Your team
            </Nameplate>
          )}
        </span>
      )}
    </div>
  );
}

/** The box the map sits in, dragged up and down when the map is taller than it. */
function MapBox({
  map,
  undercroft,
  depth,
  landmark,
  run,
  openId,
  onRoom,
  team,
  onTeamCreature,
  partner,
  layout: way,
}: Pick<
  CaveSceneProps,
  | 'map'
  | 'undercroft'
  | 'depth'
  | 'landmark'
  | 'run'
  | 'openId'
  | 'onRoom'
  | 'team'
  | 'onTeamCreature'
  | 'partner'
> & { map: DungeonMapView; layout: CaveLayout }) {
  const wide = useWide();
  const reduced = usePrefersReducedMotion();
  // The outer box is the room the scene leaves (it never depends on what is in it); the scroller inside it is dragged when the map is taller.
  const outer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const plated = useMemo(
    () => (way === 'trimmed' ? platedRooms(map, run) : undefined),
    [way, map, run],
  );
  const options = useMemo(
    () =>
      optionsFor(way, { field: { width: 0, height: 0 }, map, undercroft, wide, mouth: false, run }),
    [way, wide, map, undercroft, run],
  );
  const layout = useMemo(() => stackLayout(map, undercroft, options), [map, undercroft, options]);
  const across = way === 'across';
  const deep = undercroft.length > 0;
  const [sized, setSized] = useState<MapSize | null>(null);
  useLayoutEffect(() => {
    const el = outer.current;
    if (el === null) return undefined;
    let frame = 0;
    const measure = (): void => {
      setSized(
        mapSize(
          { width: el.clientWidth, height: el.clientHeight - PLATE_ROOM - SHEET_TOP },
          layout,
          deep,
          sizeOptions(way),
        ),
      );
    };
    measure();
    // Measured in a frame of its own: the size changes what the box holds, which must not feed back into the same observation.
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [layout.width, layout.height, deep, way]);
  useDragScroll(box);
  // The scene's side walls stand close to the map (`--cave-map-w`, cave-canvas.css), not at the edge of a wide window.
  // (A map that runs across stands beside the arch and fills the scene's width: the walls are the scene's own edges.)
  const mapWidth = across ? undefined : sized?.size;
  useLayoutEffect(() => {
    const scene = outer.current?.closest<HTMLElement>('.cave-scene');
    if (scene === null || scene === undefined || mapWidth === undefined) return undefined;
    scene.style.setProperty('--cave-map-w', `${String(mapWidth)}px`);
    return () => {
      scene.style.removeProperty('--cave-map-w');
    };
  }, [mapWidth]);
  const tall = sized?.tall === true;
  const at = run?.at ?? null;
  const shown = useRef(false);
  // A dragged map opens on the team (or the last room walked, for a finished run), and follows it as it moves.
  useEffect(() => {
    const el = box.current;
    if (el === null || !tall) return;
    const board = el.querySelector<HTMLElement>('.dmap-board');
    if (board === null) return;
    const rooms = [...board.querySelectorAll<HTMLElement>('.dmap-slot')];
    const here =
      rooms.find((r) => r.dataset['status'] === 'current') ??
      [...rooms].reverse().find((r) => r.dataset['status'] === 'visited');
    const edge = board.getBoundingClientRect();
    const to =
      here === undefined
        ? 0
        : across
          ? startOffset(
              here.getBoundingClientRect().left - edge.left,
              here.offsetWidth,
              board.offsetWidth,
              el.clientWidth,
            )
          : startOffset(
              here.getBoundingClientRect().top - edge.top,
              here.offsetHeight,
              board.offsetHeight,
              el.clientHeight,
            );
    el.scrollTo({
      ...(across ? { left: to } : { top: to }),
      behavior: shown.current && !reduced ? 'smooth' : 'auto',
    });
    shown.current = true;
  }, [tall, sized?.size, at, run?.status, across]);
  const band = layout.bands[0];
  return (
    <>
      <div class="cave-fit" ref={outer}>
        <div
          class="cave-scroll"
          data-tall={tall ? 'yes' : undefined}
          data-orientation={orientationOf(way)}
          ref={box}
        >
          <div class="cave-sheet" data-orientation={orientationOf(way)}>
            {band !== undefined && (
              <div
                class="cave-under"
                aria-hidden="true"
                ref={cssVars(
                  across
                    ? { '--under-left': `${String((band.x / layout.width) * 100)}%` }
                    : { '--under-top': `${String((band.y / layout.height) * 100)}%` },
                )}
              />
            )}
            <div
              class="cave-map"
              style={sized === null ? undefined : { width: `${String(sized.size)}px` }}
            >
              <DungeonMap
                map={map}
                undercroft={undercroft}
                depth={depth}
                state={run}
                landmark={landmark}
                canvas={{
                  openId,
                  onRoom,
                  layout: options,
                  ...(plated === undefined ? {} : { plated }),
                  dense: sized?.dense === true,
                  decor: decorOf,
                  ...(team === null
                    ? {}
                    : {
                        team: (
                          <TeamOnMap team={team} onCreature={onTeamCreature} partner={partner} />
                        ),
                      }),
                }}
              />
            </div>
          </div>
        </div>
        <PanHint target={box} id="cave-canvas-map" axis={across ? 'x' : 'y'} />
      </div>
    </>
  );
}

/** Scale of the tiles and props: whole pixels per art pixel. */
const ART_SCALE = 2;

/**
 * Scenery on a room: the stair beside the way down. The camp has no prop: its room icon is the fire already (a second fire beside it
 * said the same thing twice, and the art's `campfire-prop` stays in the library for another place).
 */
function decorOf(_node: DungeonMapNode, descent: boolean): ComponentChildren {
  if (descent) {
    return (
      <span class="cave-prop cave-prop-stair" aria-hidden="true">
        <Sprite sprite={caveSprite('cracked-stair')} scale={ART_SCALE} />
      </span>
    );
  }
  return null;
}

/**
 * The arch and the map together, in the room the scene leaves them. The window decides how they stand (`planCave`): the arch over the map,
 * or in a short landscape window the arch at the left of a map that runs across.
 */
function CaveField(p: CaveSceneProps) {
  const wide = useWide();
  const field = useRef<HTMLDivElement>(null);
  const [way, setWay] = useState<CaveLayout>('down');
  const map = p.map;
  const undercroft = p.undercroft;
  const hasMouth = p.mouth !== null;
  const trayFold = p.trayFold;
  useLayoutEffect(() => {
    const el = field.current;
    if (el === null || map === null) return undefined;
    let frame = 0;
    const measure = (): void => {
      const field = { width: el.clientWidth, height: el.clientHeight };
      const plan = { map, undercroft, wide, mouth: hasMouth, run: p.run };
      setWay(planCave({ field, ...plan }));
      // The room as it is with the tray open: what a folded tray gave is taken off, so folding does not unfold itself again.
      if (trayFold !== undefined) {
        trayFold.onNeed(
          needsFold(trayFold.variant, {
            field: { width: field.width, height: field.height - trayFold.give },
            ...plan,
          }),
        );
      }
    };
    measure();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [map, undercroft, wide, hasMouth, trayFold?.variant, trayFold?.give, runKey(p.run)]);
  return (
    <div class="cave-field" data-layout={way} ref={field}>
      {p.mouth !== null && <Mouth mouth={p.mouth} scale={mouthScaleOf(way)} partner={p.partner} />}
      {map === null ? (
        <p class="muted cave-nomap">The map is not here yet.</p>
      ) : (
        <MapBox
          map={map}
          undercroft={undercroft}
          depth={p.depth}
          landmark={p.landmark}
          run={p.run}
          openId={p.openId}
          onRoom={p.onRoom}
          team={p.team}
          onTeamCreature={p.onTeamCreature}
          partner={p.partner}
          layout={way}
        />
      )}
    </div>
  );
}

export function CaveScene(p: CaveSceneProps) {
  return (
    <div
      class="rc-scene cave-scene cave-rock"
      data-state={p.state}
      {...(p.fightScale === undefined || p.fightScale === 'A' ? {} : { 'data-fill': p.fightScale })}
      ref={cssVars(caveVars(ART_SCALE))}
    >
      <span class="cave-wall cave-wall-top" aria-hidden="true" />
      <span class="cave-wall cave-wall-left" aria-hidden="true" />
      <span class="cave-wall cave-wall-right" aria-hidden="true" />
      <SceneTop label="Cave overviews" plates={p.plates} />
      {p.stage !== undefined && p.stage !== null ? (
        <div class="rc-stage">{p.stage}</div>
      ) : (
        <>
          <CaveField {...p} />
          {p.hint !== undefined && p.hint !== null && (
            <p class="rc-hint muted small" role="status">
              {p.hint}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** The Cave's rock and now line before today has loaded, so the canvas place does not jump when the map arrives. */
export function CaveLoading() {
  return (
    <PlaceCanvas
      label="Cave"
      caption={
        <div class="rc-now" data-now="loading">
          <NowText now={{ text: 'Loading the cave...', tap: null }} onNow={() => undefined} />
        </div>
      }
      left={null}
      right={null}
      scene={
        <div
          class="rc-scene cave-scene cave-rock"
          data-state="loading"
          ref={cssVars(caveVars(ART_SCALE))}
        >
          <span class="cave-wall cave-wall-top" aria-hidden="true" />
          <span class="cave-wall cave-wall-left" aria-hidden="true" />
          <span class="cave-wall cave-wall-right" aria-hidden="true" />
          <SceneTop label="Cave overviews" plates={[]} />
        </div>
      }
    />
  );
}
