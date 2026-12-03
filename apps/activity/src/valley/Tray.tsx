/**
 * The creature tray: the roster along the bottom of the valley (the party prototype's camp, adapted). Each
 * creature is a button with its sprite, "Lv N" under it, and at most one mark on it, one shape per state: a bag
 * (home with loot), "!" (done at the forge), an up arrow (can evolve), an anvil (working), a dark silhouette
 * with a pack and the destination's element (away), an anvil (working or smithing at the Forge), a small "z" (resting at the fire, the valley's systems), the destination's element (scouting). A free creature carries no mark; it idles. One row when they all fit across, else two rows on a
 * phone (more creatures scroll sideways behind a cue), one row on a wide window. Tapping one opens the Paddock.
 */
import { expeditionContent } from '@creatures/game';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Creature } from '../api';
import { silhouettePalette } from '../art';
import { cssVars } from '../css-vars';
import { glyphOrUnknown } from '../glyphs';
import { Sprite } from '../sprites/Sprite';
import { creatureSpriteOrFallback } from '../sprites/creature-sprites';
import { PACK_ART } from '../sprites/pack-art';
import { creatureName, elementName } from '../game';
import { partnerWords, type PartnerPaint } from '../reaction-partners';
import { GameIcon } from '../ui/GameIcon';
import { partnerTouchProps } from '../ui/partner-touch';
import { partnerClasses } from '../ui/slot-cue';
import { Nameplate } from '../ui/Nameplate';
import { TOUCH_HOLD_MS, type Point } from '../dnd-core';
import { busyReason } from '../gear-view';
import type { DropOutcome } from '../slot-outcome';
import { DragGhost } from '../ui/DragGhost';
import { LiveRegion } from '../ui/LiveRegion';
import { useDragDrop, type DragDrop } from '../use-drag-drop';
import { UpArrow } from './parts';
import { seatAt } from './seat-parts';
import { trayBadge, trayFor, type TrayBadge, type TrayInput } from './tray-state';

/** The mark on a creature: one shape per state; nothing for a free one. */
function Mark({ badge }: { badge: TrayBadge }) {
  switch (badge.state) {
    case 'loot':
      return (
        <span class="vy-mark vy-mark-say">
          <Sprite sprite={glyphOrUnknown('satchel')} scale={2} />
        </span>
      );
    case 'ready':
      return (
        <span class="vy-mark vy-mark-say">
          <span class="vy-bang pix">!</span>
        </span>
      );
    case 'evolve':
      return (
        <span class="vy-mark vy-mark-say">
          <UpArrow />
        </span>
      );
    case 'job':
    case 'smithing':
      return (
        <span class="vy-mark">
          <Sprite sprite={glyphOrUnknown('anvil')} scale={2} />
        </span>
      );
    case 'scouting':
    case 'trip': {
      const element = expeditionContent.destinations.find(
        (d) => d.id === badge.destination,
      )?.element;
      return element == null ? null : (
        <span class="vy-mark">
          <GameIcon icon={{ kind: 'element', element }} scale={2} />
        </span>
      );
    }
    case 'trading':
      return (
        <span class="vy-mark">
          <Sprite sprite={glyphOrUnknown('gem')} scale={2} />
        </span>
      );
    case 'helping':
      return (
        <span class="vy-mark">
          <Sprite sprite={glyphOrUnknown('hand')} scale={2} />
        </span>
      );
    case 'studying':
      return (
        <span class="vy-mark">
          <Sprite sprite={glyphOrUnknown('journal')} scale={2} />
        </span>
      );
    case 'resting':
      return (
        <span class="vy-mark">
          <span class="vy-zz pix" aria-hidden="true">
            z
          </span>
        </span>
      );
    case 'free':
      return null;
  }
}

/**
 * A screen's own mark on a tray creature, in place of the valley's (`marks` of the `Tray`): the raid's "on the board" and "out this
 * weekend". `state` is the CSS class suffix (`vy-mon-<state>`), `label` is said to assistive technology, `mark` is the small picture.
 */
export interface TrayMark {
  /**
   * The CSS class suffix. Three values are the tray's own and draw their picture when `mark` is left out: `board` (a check: already on
   * the screen's board), `out` (a skull, and the creature dims and greys: out of play) and `away` (a dark silhouette with a pack).
   */
  state: string;
  label: string;
  mark?: ComponentChildren;
}

/** The picture of a built-in mark state (`board`, `out`), or null for any other. */
function builtInMark(state: string): ComponentChildren {
  switch (state) {
    case 'board':
      return <Sprite sprite={glyphOrUnknown('check')} scale={2} />;
    case 'out':
      return <Sprite sprite={glyphOrUnknown('skull')} scale={2} />;
    default:
      return null;
  }
}

export function TrayCreature({
  creature,
  input,
  index,
  onPick,
  drag,
  mark,
  partner,
  picked,
  tapLabel = 'Opens the Paddock.',
}: {
  creature: Creature;
  input: TrayInput;
  index: number;
  onPick: () => void;
  /** Given: the creature can be picked up (the Signpost lets a hand carry it to a seat). */
  drag?: TrayDrag;
  /** The screen's own mark and spoken name; absent: the valley's (`trayBadge`) and "Opens the Paddock.". */
  mark?: TrayMark | undefined;
  /** Given: the creature shows the reaction-partner highlight (`paint`) and tells the screen when it is touched (`touch`). */
  partner?: TrayPartner | undefined;
  /**
   * The creature is the one picked (a draft, not yet sent: the House's creature in hand): the gold ring (`--ring-picked`) and
   * `aria-pressed`. Leave it out where the tray's creatures are not a pick; `false` is a pick that is another creature.
   */
  picked?: boolean;
  /** What a tap does, said after the valley's label (the places where it is not the Paddock say so). */
  tapLabel?: string;
}) {
  const badge = trayBadge(creature, input);
  const paint = partner?.paint(creature.id);
  const cue = paint?.partner;
  const label = mark === undefined ? `${badge.label} ${tapLabel}` : mark.label;
  const sprite = creatureSpriteOrFallback(creature.species);
  const away = mark === undefined ? badge.state === 'trip' : mark.state === 'away';
  const picture = mark === undefined ? null : (mark.mark ?? builtInMark(mark.state));
  return (
    <button
      type="button"
      class={[
        `vy-mon vy-mon-${mark === undefined ? badge.state : mark.state}`,
        ...(cue === undefined ? [] : partnerClasses(cue)),
        ...(paint?.dim === true ? ['partner-dim'] : []),
        ...(picked === true ? ['vy-mon-picked'] : []),
      ].join(' ')}
      data-creature={creature.id}
      {...(picked === undefined ? {} : { 'aria-pressed': picked })}
      aria-label={cue === undefined ? label : `${label} ${partnerWords(cue, elementName)}`}
      {...partnerTouchProps(partner?.touch, creature.id)}
      onClick={(e) => {
        // The click that ends a drag is not a tap.
        if (drag?.consumeClick() === true) {
          e.preventDefault();
          return;
        }
        onPick();
      }}
      {...(drag === undefined
        ? {}
        : {
            onPointerDown: (e: PointerEvent) => {
              drag.startDrag(creature.id, e);
            },
          })}
      ref={cssVars({ '--i': index })}
    >
      <span class="vy-mon-head">
        {mark === undefined ? (
          <Mark badge={badge} />
        ) : (
          picture !== null && <span class="vy-mark vy-mark-say">{picture}</span>
        )}
      </span>
      <span class="vy-mon-body">
        <Sprite
          sprite={sprite}
          scale={3}
          class="vy-mon-sprite"
          {...(away ? { palette: silhouettePalette(sprite) } : {})}
        />
        {away && (
          <span class="vy-mon-pack">
            <Sprite sprite={PACK_ART} scale={2} />
          </span>
        )}
      </span>
      <span class="vy-mon-lv">
        <Nameplate size="sm" level={creature.level} levelPrefix="Lv" />
      </span>
    </button>
  );
}

/** The reaction-partner highlight on a tray: what each creature is drawn with, and where touch is reported (`use-reaction-partners.ts`). */
export interface TrayPartner {
  paint: (creatureId: string) => PartnerPaint | undefined;
  touch: (creatureId: string | null) => void;
}

/** What lets a hand carry a tray creature: `startDrag` and `consumeClick` of `useDragDrop`. */
export interface TrayDrag {
  startDrag: (creatureId: string, event: PointerEvent) => void;
  consumeClick: () => boolean;
}

/** How many creatures stand side by side in a tray `width` CSS px wide (the CSS: 72 px columns, 4 px gaps, 6 px padding). */
export function trayColumnsFit(width: number): number {
  return Math.max(1, Math.floor((width - 12 + 4) / (72 + 4)));
}

export function Tray({
  creatures,
  input,
  onPick,
  label,
  drag,
  marks,
  dropId,
  oneRow = false,
  partner,
  picked,
  tapLabel,
  note,
}: {
  creatures: readonly Creature[];
  input: TrayInput;
  onPick: (id: string) => void;
  label: string;
  /** A short note the tray wears on its top edge ("Team full · 3 / 3" while a creature is carried and every seat is used). Drawn only: the refused drop is announced by the screen, so a drag never repeats it. */
  note?: string | undefined;
  /** Given: each creature can be picked up and carried (what a drop means is the screen's own business). */
  drag?: TrayDrag;
  /** Given: the screen's own mark for each creature (state `free` and a null `mark`: none), in place of the valley's. */
  marks?: (creature: Creature) => TrayMark;
  /** Given: the tray is itself a place to drop a creature (`data-drop-id`, for the screen's hit test). */
  dropId?: string;
  /** Always one row, scrolling sideways behind the arrow when they do not fit (the Cave on a phone, which keeps its scene tall). */
  oneRow?: boolean;
  /** Given: the id of the creature that is picked (a draft): it wears the gold ring (`TrayCreature.picked`), the rest are unpressed. */
  picked?: string | null;
  /** Given: touching a creature (the pointer over it, the keyboard focus on it) lights its reaction partners here and on the scene. */
  partner?: TrayPartner | undefined;
  /** What a tap on a creature does, for the spoken label of the valley's own marks (default: "Opens the Paddock."). */
  tapLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // One row when every creature fits across (the tray is as tall as its content); two rows, scrolling sideways, when not.
  const [rows, setRows] = useState(oneRow || creatures.length <= 1 ? 1 : 2);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    const fit = (): void => {
      setRows(oneRow || creatures.length <= trayColumnsFit(el.clientWidth) ? 1 : 2);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [creatures.length, oneRow]);
  useEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    const check = (): void => {
      setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    check();
    el.addEventListener('scroll', check);
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', check);
      observer.disconnect();
    };
  }, [creatures.length]);
  return (
    <section class={`vy-tray${more ? ' has-more' : ''}`} aria-label={label} data-drop-id={dropId}>
      <div class="vy-tray-scroll" ref={ref}>
        <div class="vy-tray-grid" data-rows={rows}>
          {creatures.map((c, i) => (
            <TrayCreature
              key={c.id}
              creature={c}
              input={input}
              index={i}
              onPick={() => {
                onPick(c.id);
              }}
              {...(drag === undefined ? {} : { drag })}
              {...(tapLabel === undefined ? {} : { tapLabel })}
              {...(marks === undefined ? {} : { mark: marks(c) })}
              {...(partner === undefined ? {} : { partner })}
              {...(picked === undefined ? {} : { picked: picked === c.id })}
            />
          ))}
        </div>
      </div>
      {more && <span class="vy-tray-more" aria-hidden="true" />}
      {note !== undefined && (
        <span class="vy-tray-note" aria-hidden="true">
          <Nameplate size="sm" tone="gold">
            {note}
          </Nameplate>
        </span>
      )}
    </section>
  );
}

/** An upward drag of this many px on a folded tray's handle opens it (a finger pulling the tray up). */
const PULL_OPEN = 8;

/**
 * A tray that folds away to a handle until it is wanted: the handle is a slim wooden tab under the scene, the tray (its `children`) opens
 * over the foot of the scene, lying on the handle, so the scene does not move or change size. A tap on the handle, or a drag started on it
 * and pulled up, opens it; the handle closes it again. The tray stays mounted while folded (a hand carrying a creature, or a line for
 * assistive technology, lives in it) and is only hidden.
 */
export function FoldedTray({
  label,
  open,
  onToggle,
  live,
  children,
}: {
  /** The handle's plate ("Your creatures"). */
  label: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** Text for assistive technology (the drop's "Added X"): kept outside the hidden tray, so it is heard while the tray is folded. */
  live?: ComponentChildren;
  children: ComponentChildren;
}) {
  const pulled = useRef<number | null>(null);
  const swallow = useRef(false);
  return (
    <div
      class="vy-tray-fold"
      data-open={open ? 'yes' : undefined}
      onKeyDown={(event) => {
        // Escape (with the focus in the tray or on its handle) folds an open tray away.
        if (open && event.key === 'Escape') onToggle(false);
      }}
    >
      {live !== undefined && live !== null && <LiveRegion>{live}</LiveRegion>}
      <div class="vy-tray-over" hidden={!open}>
        {children}
      </div>
      <button
        type="button"
        class="vy-tray-handle tap-44"
        aria-expanded={open}
        aria-label={`${label}. ${open ? 'Folds them away.' : 'Opens them.'}`}
        onPointerDown={(event) => {
          pulled.current = event.clientY;
        }}
        onPointerMove={(event) => {
          if (pulled.current === null || open) return;
          if (pulled.current - event.clientY >= PULL_OPEN) {
            pulled.current = null;
            swallow.current = true;
            onToggle(true);
          }
        }}
        onPointerUp={() => {
          pulled.current = null;
        }}
        onPointerCancel={() => {
          pulled.current = null;
        }}
        onClick={() => {
          if (swallow.current) {
            swallow.current = false;
            return;
          }
          onToggle(!open);
        }}
      >
        <Nameplate size="sm" tone="bone">
          {label}
        </Nameplate>
        <span class="vy-tray-chevron" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * What a canvas place's hand needs (`useCanvasDrop`): the root element that holds the scene and the tray (`stripRef`, for the
 * hit test and the edge scroll), the drag itself, and the seat a carried creature is over. Spread `host` on the place's root
 * (`class="pc-host"`): it carries the ref and the `data-over` mark.
 */
export interface CanvasDrop {
  drag: DragDrop<string>;
  stripRef: { current: HTMLDivElement | null };
  /** The id of the seat a carried creature is over, or null. */
  over: string | null;
  host: {
    ref: { current: HTMLDivElement | null };
    'data-over': string | undefined;
  };
}

/**
 * The hand of a canvas place: a creature of the tray is carried onto a seat (`CanvasTarget` `seat`, found by `locate`, default the
 * `[data-seat]` under the point). `onDrop` gets the seat's id (null: dropped off any seat, or cancelled) and answers with the outcome;
 * a drag never opens a drawer. Pointer-events only, with the touch hold the valley uses everywhere.
 */
export function useCanvasDrop({
  busy,
  locate = (p) => seatAt(p.x, p.y),
  onDrop,
}: {
  busy: boolean;
  locate?: (point: Point) => string | null;
  onDrop: (creatureId: string, seatId: string | null) => DropOutcome<unknown>;
}): CanvasDrop {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const drag = useDragDrop<string>({
    disabled: busy,
    stripRef,
    touchHoldMs: TOUCH_HOLD_MS,
    locate,
    onDrop,
  });
  const over = drag.drag?.over ?? null;
  return {
    drag,
    stripRef,
    over,
    host: {
      ref: stripRef,
      'data-over': over ?? undefined,
    },
  };
}

/**
 * The creature tray of a canvas place, drawn as the places draw it: the tray (the valley's order, `trayFor`), the ghost of the
 * creature a hand carries, and a line for assistive technology. Give it `drag` from `useCanvasDrop` to let a hand carry a creature.
 * `filterBusy` leaves out creatures that are busy or away (the places where only a free creature can be posted).
 */
export function CanvasTray({
  creatures,
  input,
  label,
  drag,
  filterBusy = false,
  oneRow = false,
  marks,
  dropId,
  partner,
  picked,
  tapLabel,
  live,
  onPick,
}: {
  creatures: readonly Creature[];
  input: TrayInput;
  label: string;
  /** From `useCanvasDrop`: absent, no creature can be picked up. */
  drag?: DragDrop<string>;
  filterBusy?: boolean;
  oneRow?: boolean;
  marks?: (creature: Creature) => TrayMark;
  dropId?: string;
  partner?: TrayPartner | undefined;
  /** The id of the creature that is picked (the House's creature in hand): see `Tray`. */
  picked?: string | null;
  tapLabel?: string;
  /** Text for assistive technology, announced politely when it changes (the Market's broker line). */
  live?: ComponentChildren;
  /** A tap on a creature: the Paddock, as everywhere in the valley. */
  onPick: (id: string) => void;
}) {
  const ordered = trayFor(
    filterBusy ? creatures.filter((c) => busyReason(c) === null) : creatures,
    input,
  );
  const carried = creatures.find((c) => c.id === drag?.drag?.creatureId);
  return (
    <>
      <Tray
        creatures={ordered}
        input={input}
        label={label}
        onPick={onPick}
        oneRow={oneRow}
        {...(drag === undefined ? {} : { drag })}
        {...(marks === undefined ? {} : { marks })}
        {...(dropId === undefined ? {} : { dropId })}
        {...(partner === undefined ? {} : { partner })}
        {...(picked === undefined ? {} : { picked })}
        {...(tapLabel === undefined ? {} : { tapLabel })}
      />
      {drag !== undefined && (
        <DragGhost
          ghostRef={drag.ghostRef}
          creature={
            carried === undefined
              ? undefined
              : { species: carried.species, name: creatureName(carried) }
          }
        />
      )}
      {live !== undefined && live !== null && <LiveRegion>{live}</LiveRegion>}
    </>
  );
}
