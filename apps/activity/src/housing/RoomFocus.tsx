/**
 * One room at a larger scale (`docs/design/housing.md` 4.4 and 4.5): the room drawn on the same two canvases as the
 * overview, with the housemate between them as a creature button (it breathes, and tapping it opens the creature popover). In
 * your own house every spot is a button over the picture (spoken name "Window: Tidepool Curtains", "Small floor: empty"); an
 * empty spot draws a dashed outline, a filled one nothing extra, and a tap asks for the spot's picker (`onSpot`). Displays are
 * buttons that open a popover listing what they show. In a visit (`mode: 'visit'`) nothing can be changed: the pieces and
 * displays are tappable pictures that open a popover with the name, the set and a line. The wallpaper and the floor are two
 * small dropdown triggers under the room (own house) that ask for the skin picker (`onSkin`).
 */
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { type HousemateView, type HouseView, type RoomPhase } from '@creatures/game';
import { housing } from '@creatures/game/housing-content';
import { cssVars } from '../css-vars';
import { creatureName, getSpecies } from '../game';
import { useElementWidth } from '../hooks';
import { useSize } from '../valley/parts';
import { shinyPalette } from '../art';
import { SmallCreature } from '../SmallCreature';
import { creatureSpriteOrFallback } from '../sprites/creature-sprites';
import { Sprite } from '../sprites/Sprite';
import { usePopoverTrigger } from '../PopoverHost';
import type { CreatureInfo } from '../creature-info';
import { PopoverCard, popupProps } from '../ui/Popover';
import { PanHint } from '../ui/PanHint';
import { Nameplate } from '../ui/Nameplate';
import { openerOf, ToolCue, type Opener } from '../valley/PlaceCanvas';
import { Tag } from '../ui/Tag';
import { useDragScroll } from '../ui/use-drag-scroll';
import { pieceArt, shellArt } from './house-art';
import {
  composeHouse,
  composeRoom,
  sceneMinWidth,
  type SceneCreature,
  type SceneModel,
  type SceneSpot,
} from './house-scene';
import { levelMap, tintSprite } from './house-light';
import { useHousePhase } from './house-phase';
import { swapPalette } from '../sprites/sprite-data';
import { displayText, itemName, SPOT_NAMES, spotLabel } from './house-text';
import { boxVars, HOUSE_DRAWING, SceneLayer } from './HouseScene';
import {
  floorMark,
  markBox,
  markKindOf,
  visibleMarks,
  wallMark,
  type MarkLook,
} from './house-marks';
import { SkinTrigger } from './SkinTrigger';
import { hasGroundChoice } from './spot-view';

const FALLBACK_WIDTH = 390;
/** The focus view's biggest scale; a room is drawn at the largest integer up to it that fits (never less than 2). */
export const FOCUS_MAX_SCALE = 4;
export const FOCUS_MIN_SCALE = 2;
/** The focused room's picture may reach this far past the page's padding on both sides together (CSS px): a one-cell room is scale 3 on a 390 px phone. */
export const FOCUS_BLEED = 12;

/** The integer scale of a focused room `roomWidth` scene px wide in a box `boxWidth` CSS px wide. */
export function focusScale(boxWidth: number, roomWidth: number): number {
  return Math.min(
    FOCUS_MAX_SCALE,
    Math.max(FOCUS_MIN_SCALE, Math.floor(boxWidth / Math.max(1, roomWidth))),
  );
}

/** How much of its width a room may overflow the stage on each side when no drawer can cover it (a phone). */
export const ROOM_BLEED = 0.08;

/** A room in a canvas fills at most this many times its size. */
export const CANVAS_FOCUS_MAX_SCALE = 10;

/**
 * The integer scale of a room `roomWidth` x `roomHeight` scene px in a stage `boxWidth` x `boxHeight` CSS px: the largest that fits both
 * ways, never under 1 (a room never pans: what the room does not fill is the wall and floor going on, `composeRoom` `minWidth`).
 * `reserve` is the width an open drawer covers (22 rem on a wide window): the room is as big as fits beside it, so a drawer never
 * covers half of it.
 */
export function canvasFocusScale(
  boxWidth: number,
  boxHeight: number,
  roomWidth: number,
  roomHeight: number,
  reserve = 0,
  allowBleed = false,
  minScale = 1,
): number {
  // With no drawer to run under (a phone) the room may overflow the stage by up to `ROOM_BLEED` of its width on each side: the house
  // around it hides the bleed, and the next scale is worth more than a few pixels.
  const room = Math.max(1, roomWidth);
  const across = (boxWidth - reserve + FOCUS_BLEED) / room;
  const fit = Math.floor(
    Math.min(
      allowBleed ? across / (1 - 2 * ROOM_BLEED) : across,
      boxHeight / Math.max(1, roomHeight),
    ),
  );
  return Math.min(CANVAS_FOCUS_MAX_SCALE, Math.max(minScale, fit));
}

/** Each spot's stacking layer: the biggest box lowest, so what is small (and what hangs in front of something big) is the one that is tapped. */
export function spotLayers(
  spots: readonly { spotId: string; w: number; h: number }[],
): Map<string, number> {
  const bySize = [...spots].sort((a, b) => b.w * b.h - a.w * a.h);
  return new Map(bySize.map((s, i) => [s.spotId, i]));
}

/** The popover info of a housemate; the owner's name is shown only on someone else's. */
export function housemateInfo(mate: HousemateView, owner: string | null): CreatureInfo {
  const species = getSpecies(mate.creature.species);
  return {
    name: creatureName({ nickname: mate.creature.nickname, species: mate.creature.species }),
    species: mate.creature.species,
    level: mate.creature.level,
    element: species?.element ?? 'tide',
    role: species?.role ?? 'guard',
    shiny: mate.creature.shiny,
    ...(owner === null ? { creatureId: mate.creature.id } : { ownerName: owner }),
  };
}

/** A spot as a tappable picture or an empty frame: asks `onPick` (own), or opens a popover about what is there. */
function SpotButton({
  spot,
  scale,
  layer,
  label,
  selected,
  onPick,
  peek,
  plate,
  mark,
}: {
  spot: SceneSpot;
  scale: number;
  /** Stacking above the other spots: the smaller a spot's box, the higher, so a lamp over a shelf cannot hide the shelf. */
  layer: number;
  label: string;
  selected: boolean;
  /** Own house: the tap asks for the spot's picker. Absent: the tap opens a popover (`peek`). */
  onPick: ((opener: Opener) => void) | undefined;
  peek: { title: string; short: string | undefined; lines: string[]; piece: string | null } | null;
  /** The spot's short name on a plate under it (a canvas place: every clickable thing wears one). */
  plate?: string;
  /** An empty spot of your own room wears the shared slot mark (unless a smaller spot's mark would meet it). */
  mark?: MarkLook;
}) {
  const { host, ref, open } = usePopoverTrigger<HTMLButtonElement>();
  const empty = spot.pieceId === null && spot.type !== 'display';
  return (
    <button
      ref={(el) => {
        ref.current = el;
        boxVars(spot, scale)(el);
        el?.style.setProperty('z-index', String(3 + layer));
      }}
      type="button"
      class="house-spot"
      data-empty={empty ? 'true' : undefined}
      data-selected={selected ? 'true' : undefined}
      data-type={spot.type}
      aria-label={label}
      {...(onPick === undefined ? popupProps(open) : {})}
      onClick={(event) => {
        if (onPick !== undefined) {
          onPick(openerOf(event.currentTarget));
          return;
        }
        if (host === null || ref.current === null || peek === null) return;
        host.openCustom(`house-spot:${spot.roomId}:${spot.spotId}`, ref.current, {
          label: peek.title,
          body: (
            <PopoverCard
              {...(peek.piece === null
                ? {}
                : { visual: <Sprite sprite={pieceArt(peek.piece).sprite} scale={2} /> })}
              title={peek.title}
              {...(peek.short === undefined ? {} : { short: peek.short })}
              {...(peek.lines.length === 0 ? {} : { lines: peek.lines })}
            >
              {peek.piece !== null && setNameOf(peek.piece) !== null && (
                <Tag>{setNameOf(peek.piece)}</Tag>
              )}
            </PopoverCard>
          ),
        });
      }}
    >
      {mark !== undefined && <SlotMark spot={spot} look={mark} scale={scale} />}
      {plate !== undefined && <ToolCue name={plate} inside />}
    </button>
  );
}

/**
 * The shared mark of an empty furniture spot (`valley-shared-marks` `slot-floor-*` / `slot-wall`): a normal look and a hover look, one
 * shown at a time by `house-canvas.css` (hover and keyboard focus show the hover look; the gold arrow stays the focus cue).
 */
function SlotMark({ spot, look, scale }: { spot: SceneSpot; look: MarkLook; scale: number }) {
  const kind = markKindOf(spot.type);
  if (kind === null) return null;
  const box = markBox(spot, kind);
  const at = {
    '--mx': `${String((box.x - spot.x) * scale)}px`,
    '--my': `${String((box.y - spot.y) * scale)}px`,
  };
  const pick = (hover: boolean) =>
    kind === 'wall' ? wallMark(look, hover) : floorMark(spot.w, look, hover);
  return (
    <span class="slot-mark" aria-hidden="true" ref={cssVars(at)}>
      <Sprite sprite={pick(false)} scale={scale} class="slot-mark-rest" />
      <Sprite sprite={pick(true)} scale={scale} class="slot-mark-hover" />
    </span>
  );
}

/** The name of the set a piece belongs to, or null for a wild piece. */
function setNameOf(pieceId: string): string | null {
  const piece = housing.pieces.find((p) => p.id === pieceId);
  const set =
    piece?.set === undefined || piece.set === null
      ? undefined
      : housing.sets.find((s) => s.id === piece.set);
  return set?.name ?? null;
}

/** The light level (0 to 3) under a scene pixel. */
function levelAt(levels: Uint8Array | null, width: number, x: number, y: number): 0 | 1 | 2 | 3 {
  const v = levels?.[Math.floor(y) * width + Math.floor(x)] ?? 0;
  return v >= 3 ? 3 : v === 2 ? 2 : v === 1 ? 1 : 0;
}

/** A housemate asleep in its bed: the creature as a button, breathing. */
function Sleeper({
  mate,
  at,
  scale,
  owner,
  phase,
  level,
  plate = false,
}: {
  mate: SceneCreature;
  at: { x: number; y: number };
  scale: number;
  owner: string | null;
  phase: RoomPhase;
  level: 0 | 1 | 2 | 3;
  /** The housemate wears a name plate under its bed (a canvas place). */
  plate?: boolean;
}) {
  const info = housemateInfo(mate.housemate, owner);
  const species = mate.housemate.creature.species;
  const shiny = mate.housemate.creature.shiny;
  const palette = shiny ? shinyPalette(species) : undefined;
  // The sleeper in the light of the room, made once per creature, phase and light level (not on every render).
  const night = useMemo(() => {
    if (phase === 'day') return null;
    const base = creatureSpriteOrFallback(species);
    const pal = shiny ? shinyPalette(species) : undefined;
    return tintSprite(pal === undefined ? base : swapPalette(base, pal), 'creature', phase, level);
  }, [species, shiny, phase, level]);
  return (
    <div
      class="house-sleeper"
      ref={cssVars({ '--x': `${String(at.x * scale)}px`, '--y': `${String(at.y * scale)}px` })}
    >
      <SmallCreature
        id={mate.housemate.creature.id}
        info={info}
        label={`${info.name}, level ${String(info.level)}, asleep`}
        class="house-creature"
      >
        {night === null ? (
          <Sprite
            sprite={creatureSpriteOrFallback(species)}
            scale={scale}
            bob
            {...(palette === undefined ? {} : { palette })}
          />
        ) : (
          <Sprite sprite={night} scale={scale} bob />
        )}
        {plate && (
          <span class="cv-plate cv-plate-in" aria-hidden="true">
            <Nameplate size="sm" level={info.level}>
              {info.name}
            </Nameplate>
          </span>
        )}
      </SmallCreature>
      {/* The "z" over the sleeper, as the house view draws it. */}
      <span
        class="house-z"
        aria-hidden="true"
        ref={cssVars({ '--zx': `${String(12 * scale)}px`, '--zy': `${String(-8 * scale)}px` })}
      >
        <Sprite sprite={shellArt('z')} scale={scale} />
      </span>
    </div>
  );
}

export interface RoomFocusProps {
  house: HouseView;
  roomId: string;
  mode: 'own' | 'visit';
  /** Own house: a spot was tapped (its picker opens); `opener` is the spot's button. */
  onSpot?: (spotId: string, opener: Opener) => void;
  /** Own house: the wallpaper, floor, trim or ceiling chip (or an outdoor room's ground) was tapped. */
  onSkin?: (kind: 'wall' | 'floor' | 'trim' | 'ceiling' | 'ground', opener: Opener) => void;
  /** The spot whose picker is open (it keeps a ring). */
  selectedSpot?: string | null;
  /** The room is in a place's canvas (`valley/PlaceCanvas`): each spot and the housemate wear a name plate, and none shows a ring. */
  canvas?: boolean;
  /** In a canvas: the width (CSS px) a drawer covers on a wide window; the room is sized to fit beside it (`canvasFocusScale`). */
  reserve?: number;
  /** The width a left drawer covers while it is open: the room is centred in what both drawers leave clear. */
  reserveLeft?: number;
  /** The width the room must leave for drawers when it is sized (both sides): so opening a drawer never changes its scale. */
  fitReserve?: number;
}

/**
 * Where the room sits in a canvas that shows the rest of the house around it (CSS px, from the stage's top left): the plane of the
 * house is moved so the room is in the middle, and never so far that the plane's edge shows inside the stage.
 */
export function aroundPlace(
  at: { x: number; y: number; w: number; h: number },
  plane: { width: number; height: number },
  scale: number,
  stage: { width: number; height: number },
  reserve = 0,
  reserveLeft = 0,
  scrollX = false,
): { planeLeft: number; planeTop: number; roomLeft: number; roomTop: number } {
  const clamp = (v: number, full: number, view: number): number =>
    Math.min(0, Math.max(view - full, v));
  const planeLeft = clamp(
    Math.round(reserveLeft + (stage.width - reserveLeft - reserve) / 2 - (at.x + at.w / 2) * scale),
    plane.width * scale,
    stage.width,
  );
  const planeTop = clamp(
    Math.round(stage.height / 2 - (at.y + at.h / 2) * scale),
    plane.height * scale,
    stage.height,
  );
  // A room wider than the stage pans sideways inside its view (the view scrolls, opened on the room's middle): the plane and the room
  // then stand at their own places and only the scroll moves them.
  if (scrollX) {
    return { planeLeft: 0, planeTop, roomLeft: at.x * scale, roomTop: planeTop + at.y * scale };
  }
  return {
    planeLeft,
    planeTop,
    roomLeft: planeLeft + at.x * scale,
    roomTop: planeTop + at.y * scale,
  };
}

function aroundAt(
  around: SceneModel,
  roomId: string,
  scale: number,
  stage: { width: number; height: number },
  reserve: number,
  reserveLeft: number,
  scrollX: boolean,
): Record<string, string> {
  const at = around.rooms.find((r) => r.roomId === roomId);
  if (at === undefined) return {};
  const p = aroundPlace(at, around, scale, stage, reserve, reserveLeft, scrollX);
  return { '--rl': `${String(p.roomLeft)}px`, '--rt': `${String(p.roomTop)}px` };
}

/** The house around the focused room: its back and front pictures at the room's scale, dimmed, with the room standing out of it. */
function HouseAround({
  around,
  roomId,
  scale,
  stage,
  reserve,
  reserveLeft,
  scrollX,
}: {
  around: SceneModel;
  roomId: string;
  scale: number;
  stage: { width: number; height: number };
  reserve: number;
  reserveLeft: number;
  scrollX: boolean;
}) {
  const at = around.rooms.find((r) => r.roomId === roomId);
  const p =
    at === undefined
      ? { planeLeft: 0, planeTop: 0 }
      : aroundPlace(at, around, scale, stage, reserve, reserveLeft, scrollX);
  return (
    <div
      class="house-around"
      aria-hidden="true"
      ref={cssVars({
        '--hw': `${String(around.width * scale)}px`,
        '--hh': `${String(around.height * scale)}px`,
        '--pl': `${String(p.planeLeft)}px`,
        '--pt': `${String(p.planeTop)}px`,
      })}
    >
      <SceneLayer
        placements={around.back}
        width={around.width}
        height={around.height}
        layer="back"
        lighting={around.lighting}
      />
      <SceneLayer
        placements={around.front}
        width={around.width}
        height={around.height}
        layer="front"
        lighting={around.lighting}
      />
      <span class="house-around-dim" />
    </div>
  );
}

export function RoomFocus({
  house,
  roomId,
  mode,
  onSpot,
  onSkin,
  selectedSpot = null,
  canvas = false,
  reserve = 0,
  reserveLeft = 0,
  fitReserve,
}: RoomFocusProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  useDragScroll(viewRef);
  const boxWidth = useElementWidth(rootRef, FALLBACK_WIDTH);
  const unmeasured = useRef<HTMLDivElement>(null);
  const stage = useSize(canvas ? rootRef : unmeasured);
  const phase = useHousePhase();
  const natural = useMemo(
    () =>
      composeRoom(house, roomId, {
        content: housing,
        creatures: 'skip',
        drawing: HOUSE_DRAWING,
        phase,
      }),
    [house, roomId, phase],
  );
  // A canvas: the room is as big as fits beside a drawer, and the rest of the house goes on around it (dimmed, the real rooms next to
  // it, the sky above and the lawn under), so the stage is full. `composeHouse` is drawn a little bigger than the stage (stepped).
  const canvasScale =
    canvas && natural !== null
      ? canvasFocusScale(
          stage.width,
          stage.height,
          natural.width,
          natural.height,
          fitReserve ?? reserve + reserveLeft,
          (fitReserve ?? reserve + reserveLeft) === 0,
          // A phone never draws a room under 2: a room too wide for the stage at 2 pans sideways inside its view.
          (fitReserve ?? reserve + reserveLeft) === 0 ? 2 : 1,
        )
      : 1;
  const scrolls =
    canvas &&
    natural !== null &&
    (fitReserve ?? reserve + reserveLeft) === 0 &&
    stage.width > 0 &&
    natural.width * canvasScale > stage.width * (1 + 2 * ROOM_BLEED);
  const model = natural;
  // How wide the house is by itself: the sky and lawn go on a stage's width past it on both sides, so a room near either end can stand in
  // the middle of what a drawer leaves clear without the picture's own edge showing.
  const houseSize = useMemo(
    () =>
      canvas
        ? composeHouse(house, {
            content: housing,
            creatures: 'skip',
            drawing: HOUSE_DRAWING,
            phase,
          })
        : null,
    [house, phase, canvas],
  );
  const houseWidth = houseSize?.width ?? 0;
  const houseHeight = houseSize?.height ?? 0;
  const aroundWidth = houseWidth + 2 * sceneMinWidth(stage.width, canvasScale);
  // Sky a stage's height above the house and earth a stage's height under it: a room on any floor can stand in the stage's middle.
  const stageSteps = sceneMinWidth(stage.height, canvasScale);
  const aroundHeight = houseHeight + 2 * stageSteps;
  const around = useMemo(
    () =>
      canvas && stage.width > 0 && stage.height > 0
        ? composeHouse(house, {
            content: housing,
            creatures: 'skip',
            drawing: HOUSE_DRAWING,
            phase,
            minWidth: aroundWidth,
            minHeight: aroundHeight,
            extraBelow: stageSteps,
          })
        : null,
    [
      house,
      phase,
      canvas,
      canvasScale,
      stage.width > 0 && stage.height > 0,
      aroundWidth,
      aroundHeight,
    ],
  );
  // How lit each sleeper's bed is, so the creature is tinted like the room around it.
  const levels = useMemo(
    () => (model === null ? null : levelMap(model.lighting.lights, model.width, model.height)),
    [model],
  );
  // A room too wide for a phone's stage pans sideways inside its view, opened on its middle (and never up or down).
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (view === null) return;
    if (!scrolls || around === null) {
      view.scrollLeft = 0;
      return;
    }
    const at = around.rooms.find((r) => r.roomId === roomId);
    if (at === undefined) return;
    view.scrollLeft = Math.max(0, Math.round((at.x + at.w / 2) * canvasScale - stage.width / 2));
  }, [scrolls, roomId, canvasScale, around === null, stage.width]);
  if (model === null) return <p class="muted">That room is gone.</p>;
  const scale = canvas ? canvasScale : focusScale(boxWidth + FOCUS_BLEED, model.width);
  const layers = spotLayers(model.spots);
  // The empty spots of your own room that wear a mark: none meets another (a lamp's slot on a big floor spot hides the big one's).
  const marked = visibleMarks(
    model.spots
      .filter((spot) => spot.pieceId === null && spot.type !== 'display')
      .map((spot) => ({
        id: spot.spotId,
        type: spot.type,
        x: spot.x,
        y: spot.y,
        w: spot.w,
        h: spot.h,
      })),
  );
  const view = house.rooms.find((r) => r.id === roomId);
  const own = mode === 'own';
  const owner = own ? null : house.owner.name;
  return (
    <div
      class="house-focus"
      data-mode={mode}
      data-scale={scale}
      data-canvas={canvas ? 'yes' : undefined}
      data-around={around === null ? undefined : 'yes'}
      data-scroll={scrolls ? 'yes' : undefined}
      ref={rootRef}
    >
      <div class="house-focus-view" ref={viewRef} data-audit-clip>
        <div
          class="house-pan"
          style={
            around !== null && scrolls
              ? `--pan-w: ${String(around.width * canvasScale)}px`
              : undefined
          }
        >
          {around !== null && (
            <HouseAround
              around={around}
              roomId={roomId}
              scale={scale}
              stage={stage}
              reserve={reserve}
              reserveLeft={reserveLeft}
              scrollX={scrolls}
            />
          )}
          <div
            class="house-stage"
            role="group"
            aria-label={model.rooms[0]?.name ?? 'Room'}
            ref={cssVars({
              '--hw': `${String(model.width * scale)}px`,
              '--hh': `${String(model.height * scale)}px`,
              ...(around === null
                ? {}
                : aroundAt(around, roomId, scale, stage, reserve, reserveLeft, scrolls)),
            })}
          >
            <SceneLayer
              placements={model.back}
              width={model.width}
              height={model.height}
              layer="back"
              lighting={model.lighting}
            />
            {model.creatures.map((c) => (
              <Sleeper
                key={c.spotId}
                mate={c}
                at={c}
                scale={scale}
                owner={owner}
                phase={phase}
                level={levelAt(levels, model.width, c.x + 8, c.y + 8)}
                plate={canvas}
              />
            ))}
            <SceneLayer
              placements={model.front}
              width={model.width}
              height={model.height}
              layer="front"
              lighting={model.lighting}
            />
            {model.spots.map((spot) => {
              if (spot.type === 'display') {
                const text = displayText(spot.display, 'Display');
                return (
                  <SpotButton
                    key={spot.spotId}
                    spot={spot}
                    scale={scale}
                    layer={layers.get(spot.spotId) ?? 0}
                    label={`${text.title}: ${text.lines[0] ?? 'nothing yet'}`}
                    selected={false}
                    onPick={undefined}
                    peek={{ title: text.title, short: undefined, lines: text.lines, piece: null }}
                    {...(canvas ? { plate: text.title } : {})}
                  />
                );
              }
              if (!own && spot.pieceId === null) return null;
              const piece =
                spot.pieceId === null ? null : housing.pieces.find((p) => p.id === spot.pieceId);
              return (
                <SpotButton
                  key={spot.spotId}
                  spot={spot}
                  scale={scale}
                  layer={layers.get(spot.spotId) ?? 0}
                  label={spotLabel(spot.type, spot.pieceId)}
                  selected={selectedSpot === spot.spotId}
                  onPick={
                    own
                      ? (opener) => {
                          onSpot?.(spot.spotId, opener);
                        }
                      : undefined
                  }
                  {...(canvas ? { plate: SPOT_NAMES[spot.type] } : {})}
                  {...(own && marked.has(spot.spotId)
                    ? { mark: phase === 'day' ? ('day' as const) : ('night' as const) }
                    : {})}
                  peek={
                    spot.pieceId === null
                      ? null
                      : {
                          title: itemName(spot.pieceId),
                          short: piece?.line,
                          lines: [],
                          piece: spot.pieceId,
                        }
                  }
                />
              );
            })}
          </div>
        </div>
      </div>
      <PanHint target={viewRef} id="house-room" />
      {own && !canvas && view !== undefined && onSkin !== undefined && (
        <RoomChips house={house} roomId={roomId} onSkin={onSkin} />
      )}
    </div>
  );
}

/**
 * A room's look chips: wallpaper, floor, trim and ceiling (an outdoor room's ground). In the page they sit under the room; in a
 * canvas place they are the strip under the scene (`PlaceCanvas` `below`).
 */
export function RoomChips({
  house,
  roomId,
  onSkin,
}: {
  house: HouseView;
  roomId: string;
  onSkin: NonNullable<RoomFocusProps['onSkin']>;
}) {
  const view = house.rooms.find((r) => r.id === roomId);
  if (view === undefined) return null;
  const outdoor = housing.rooms.find((k) => k.id === view.kind)?.outdoor ?? false;
  if (outdoor) {
    return hasGroundChoice(view.kind) ? (
      <div class="house-chips" data-chips="1">
        <SkinTrigger
          kind="ground"
          id={view.floor}
          onOpen={(opener) => {
            onSkin('ground', opener);
          }}
        />
      </div>
    ) : null;
  }
  return (
    <div class="house-chips-box">
      <div class="house-chips" data-chips="4">
        {(['wall', 'floor', 'trim', 'ceiling'] as const).map((layer) => (
          <SkinTrigger
            key={layer}
            kind={layer}
            id={view[layer]}
            onOpen={(opener) => {
              onSkin(layer, opener);
            }}
          />
        ))}
      </div>
    </div>
  );
}
