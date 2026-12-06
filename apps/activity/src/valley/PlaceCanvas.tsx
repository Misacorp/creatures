/**
 * A place as a canvas (Misa, 2026-11-11; `docs/design/ux-patterns.md`, "A place is a canvas"): the scene fills the view and never
 * scrolls, every action starts from a click on something in it, and what that click opens sits beside the canvas.
 *
 * - `CanvasTarget`: the hit-target layer. A real button laid over the scene at scene-pixel coordinates (the art under it is drawn on the
 *   canvas, the scene's things are its sprites), named for assistive technology. `slot` draws the dashed outline of something that is not
 *   there yet (an anvil to buy): a click on it starts the step that adds it.
 * - `PlaceCanvas`: the shell. On a wide window (`useWide`, 60 rem) the scene fills the whole stage and never moves or rescales while
 *   you are in it (Misa, 2026-11-15: "the view jumping around when the drawers opened"): the two drawers, `left` and `right`, each a
 *   `ui/SidePanel` of 22 rem, lie over its edges. Only when a drawer would cover the thing that was clicked, the scene is panned
 *   sideways (never rescaled) just far enough to keep it clear, and goes back when the drawer goes (`pan`; a map that scrolls on its
 *   own turns it off). On a phone there are no drawers: an open panel is its own full page with the scene hidden behind it (no drawer
 *   on a drawer), and its Back goes to the scene. The panel's content is the same component either way, normally a `ui/Wizard` (a
 *   branch of steps with Back and one gold action).
 * - The cue: a clickable thing in the scene is a `CanvasTarget` with a `plate`, its short name, always shown under it (`canvas.css`,
 *   Misa's pick 2026-11-15). Decoration is no target and shows nothing.
 *
 * Which side holds what is the rule's: the right drawer acts on the one thing that was clicked in the scene (an anvil, a seat, its
 * wizard); the left drawer holds the place's collections and overviews that belong to no one spot (the bag, the floor, the plans, the
 * project board). When both are open on a phone the right one is shown.
 *
 * The place's root div is `pc-host` (`canvas.css`), the column that fills the place's section. A place that sits on a page that flows
 * (the House in the Collection group's tab, valley off) adds `data-bounded="yes"` to it: the canvas then gets a box as high as the
 * window leaves under the HUD and above the dock, instead of filling a section.
 */
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { cssVars } from '../css-vars';
import { Alert } from '../ui/Alert';
import { CloseButton } from '../ui/CloseButton';
import { DrillHead } from '../ui/DrillHead';
import { keyboardHasFocus } from '../ui/focus-return';
import { Nameplate } from '../ui/Nameplate';
import { Popover, popupProps } from '../ui/Popover';
import { clampPlate, plateExtentOf, type ClampBox } from './plate-clamp';
import { SidePanel } from '../ui/SidePanel';
import { useWide } from '../ui/wide-layout';
import { PLATES_Z } from './PlaceScene';
import type { SceneGeometry } from './SceneFrame';
import { At, Glyph } from './parts';
import { slotsIn, splitTools, tighter } from './canvas-tools-fit';
import { SpotMarkerArt, type SpotMarker } from './place-markers';
import { depthOf } from './valley-logic';

export type CanvasSide = 'left' | 'right';

/**
 * True while the canvas has a panel open (a drawer, or a page on a phone). The tools' More menu lies in the overlay, under a drawer, so it
 * shuts when one opens (`CanvasTools` reads this).
 */
export const PanelOpenContext = createContext(false);

/** The button a panel was opened from, and whether the keyboard had the focus on it (only then does the focus go back there). */
export interface Opener {
  el: HTMLElement;
  byKeyboard: boolean;
}

/** Records an opener at the moment of its click or key press, while it still has the focus. */
export function openerOf(el: HTMLElement): Opener {
  return { el, byKeyboard: typeof document !== 'undefined' && keyboardHasFocus() };
}

/**
 * The body of a panel: the step above and, pinned under it, the footer (a wizard's reason and gold button) that stays in view while
 * the step scrolls. Every panel's content is one of these.
 */
export function PanelBody({
  children,
  footer,
}: {
  children: ComponentChildren;
  footer?: ComponentChildren;
}) {
  return (
    <div class="pc-body">
      <div class="pc-scroll">{children}</div>
      {footer !== undefined && footer !== null && <div class="pc-foot">{footer}</div>}
    </div>
  );
}

/** What a drawer (or, on a phone, a page) shows. */
export interface CanvasPanel {
  /** The panel's name: the drawer's heading, and the page's on a phone. Plain text. */
  title: string;
  /** The body, drawn in a `PanelBody` (it scrolls inside the panel when it must; a step should rarely need it). */
  children: ComponentChildren;
  /** The X, the page's Back and Escape (when the body is not a wizard that takes Escape one step back first). */
  onClose: () => void;
  /**
   * The panel's first step has no Back of its own to show (a wizard's first Back is `onClose`, or the body is one step with nothing to
   * go back to): a phone's page then draws the drawer's head, the title and the X, as a drawer does, not a Back that would only repeat
   * the X (Misa, 2026-11-15). Leave it off for a body that is a drill-in with a Back to somewhere.
   */
  closeOnly?: boolean;
  /** The scene's button that opened it: a keyboard user gets the focus back there when the panel goes. */
  returnFocusTo?: Opener | null;
  /** What a phone's Back says it goes back to, said only to screen readers ("to the Forge"). */
  backLabel?: string;
  /**
   * The wizard's first step has a Back that goes somewhere (to the panel this one was opened from, not out of the drawer): a drawer
   * keeps it. Without this a drawer's first step shows only the X (Misa, 2026-11-15); a phone's page always has its Back.
   */
  keepBack?: boolean;
}

/**
 * Moves the focus into a panel when it opens and gives it back to `returnFocusTo` when it goes, but only for a keyboard user (after
 * a tap nothing is focused again, so no ring is left on the control just left; the shared rule, `ui/focus-return`).
 */
function usePanelFocus(panel: CanvasPanel) {
  const root = useRef<HTMLElement | null>(null);
  const latest = useRef(panel);
  latest.current = panel;
  useEffect(() => {
    // A phone's page hides the scene the moment it opens, which takes the focus off the button before this runs: the opener
    // recorded at the click (`openerOf`) is the one to trust; the focus now is only the fallback.
    const before = document.activeElement as HTMLElement | null;
    const byKeyboard = keyboardHasFocus();
    root.current?.focus({ preventScroll: true });
    return () => {
      const opener = latest.current.returnFocusTo;
      const back = opener?.el ?? before;
      if (
        (opener?.byKeyboard ?? byKeyboard) &&
        back !== null &&
        back !== undefined &&
        back.isConnected
      ) {
        back.focus({ preventScroll: true });
      }
    };
  }, []);
  return root;
}

/** Escape closes the panel (a wizard inside it takes Escape one step back first and stops it). */
function closeOnEscape(panel: CanvasPanel) {
  return (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    panel.onClose();
  };
}

/** A wide window's drawer: a `SidePanel` beside the scene. */
function Drawer({ panel, side }: { panel: CanvasPanel; side: CanvasSide }) {
  const root = usePanelFocus(panel);
  const titleId = useId();
  return (
    <div
      class={`pc-side pc-${side}`}
      ref={(el) => {
        root.current = el;
      }}
      tabIndex={-1}
      data-side={side}
      data-keepback={panel.keepBack === true ? 'yes' : undefined}
      onKeyDown={closeOnEscape(panel)}
    >
      <SidePanel title={panel.title} titleId={titleId} onClose={panel.onClose} class="pc-panel">
        {panel.children}
      </SidePanel>
    </div>
  );
}

/** A phone's page: the panel's content on its own, with a back control to the scene. */
/** `lines`: the place's error and notice, shown on the page too (the scene with its own copy is hidden behind a phone's page). */
function Page({
  panel,
  side,
  lines,
}: {
  panel: CanvasPanel;
  side: CanvasSide;
  lines: ComponentChildren;
}) {
  const root = usePanelFocus(panel);
  return (
    <section
      class="pc-page"
      data-keepback={panel.keepBack === true ? 'yes' : undefined}
      aria-label={panel.title}
      data-side={side}
      ref={(el) => {
        root.current = el;
      }}
      tabIndex={-1}
      onKeyDown={closeOnEscape(panel)}
    >
      {panel.closeOnly === true ? (
        // The drawer's head on a phone too: the title and the X (the first step's Back would only repeat the HUD's back arrow).
        <div class="side-panel-head pc-page-head">
          <h2 class="pc-page-title">{panel.title}</h2>
          <CloseButton size="panel" class="side-panel-close" onClick={panel.onClose} />
        </div>
      ) : (
        <DrillHead
          title={panel.title}
          backLabel={panel.backLabel ?? 'to the scene'}
          onBack={panel.onClose}
        />
      )}
      {lines}
      <div class="pc-page-body">{panel.children}</div>
    </section>
  );
}

/**
 * The cue of a button laid over a scene that is not a `CanvasTarget` (the map's corner buttons, a house's rooms): the same plate as a
 * target's (`canvas.css`, `.cv-plate`), always shown, under the button (`inside`: along its bottom edge, for a button that is itself
 * a big piece of the picture, like a room of the house).
 */
export function ToolCue({ name, inside = false }: { name: string; inside?: boolean }) {
  return (
    <span class={inside ? 'cv-plate cv-plate-in' : 'cv-plate'} aria-hidden="true">
      <Nameplate size="sm">{name}</Nameplate>
    </span>
  );
}

/** How far the scene's wrapper must move sideways so a thing at [`t0`, `t1`] is in the clear span [`lo`, `hi`] (0 when it already is). */
export function panFor(t0: number, t1: number, lo: number, hi: number, margin = 12): number {
  if (t0 >= lo && t1 <= hi) return 0;
  if (t1 > hi) return Math.min(0, hi - margin - t1);
  return Math.max(0, lo + margin - t0);
}

/**
 * The pan that keeps what was clicked (`here`, in the stage's own x) clear of the drawers (`lo` to `hi`), and no further. With nothing
 * clicked (a creature picked from the tray) the builders' corner (`crowd`) is kept clear instead, when it fits the clear stretch
 * (with `margin` each side).
 */
export function panWith(
  here: { from: number; to: number } | null,
  crowd: { from: number; to: number } | null,
  lo: number,
  hi: number,
  margin = 12,
): number {
  // What was clicked decides alone: the pan goes only as far as keeps it clear, never further, so it pushes no other target out of
  // sight (the School's stage and seats, with the helper's spot tapped). The corner decides only when nothing was clicked.
  if (here !== null) return panFor(here.from, here.to, lo, hi, margin);
  if (crowd === null || crowd.to - crowd.from > hi - lo - 2 * margin) return 0;
  return panFor(crowd.from, crowd.to, lo, hi, margin);
}

/**
 * Whether a name plate (`span`, in the stage's own x before any pan) is cut by the stage's edge (`0` to `width`) once the scene is
 * panned by `pan`: the stage clips what lies outside it, and half a plate says nothing, so such a plate is hidden whole, as a plate
 * the scene cannot hold is (`plateClamp`). The pan itself never gives way to a plate: what was clicked stays clear of the drawer (UX
 * walker, the School's helper: the "Seat" plate was cut at the left edge).
 */
export function plateIsCut(
  span: { from: number; to: number },
  pan: number,
  width: number,
): boolean {
  return span.from + pan < 0 || span.to + pan > width;
}

/** Every plate the pan had cut is whole again: with no drawer open there is no pan, so no plate is left hidden by one. */
export function clearCutPlates(root: Pick<ParentNode, 'querySelectorAll'>): void {
  for (const plate of Array.from(root.querySelectorAll<HTMLElement>('.cv-plate')))
    plate.removeAttribute('data-cut');
}

/**
 * The sideways pan of a scene under drawers (`panFor`): the thing that opened the right drawer is kept clear of it first, else the
 * thing that opened the left one. Measured in layout (before the paint, so nothing jumps) and only on a wide window. The wrapper's
 * own box does not move, so the measure takes the current pan off the opener's place.
 */
function useScenePan(
  enabled: boolean,
  left: CanvasPanel | null,
  right: CanvasPanel | null,
  stage: { current: HTMLElement | null },
  wrapper: { current: HTMLElement | null },
): number {
  const [pan, setPan] = useState(0);
  const current = useRef(0);
  current.current = pan;
  useLayoutEffect(() => {
    const root = stage.current;
    const wrap = wrapper.current;
    if (!enabled || root === null || wrap === null) {
      if (root !== null) clearCutPlates(root);
      setPan(0);
      return undefined;
    }
    const measure = (): void => {
      const leftEl = root.querySelector<HTMLElement>('.pc-left');
      const rightEl = root.querySelector<HTMLElement>('.pc-right');
      const box = root.getBoundingClientRect();
      const lo = leftEl === null ? 0 : leftEl.getBoundingClientRect().right - box.left;
      const hi = rightEl === null ? box.width : rightEl.getBoundingClientRect().left - box.left;
      if (left === null && right === null) {
        // No drawer, no pan: every plate is whole again (a plate cut while a drawer was open must not stay hidden once it has closed).
        clearCutPlates(root);
        setPan(0);
        return;
      }
      const opener = (right !== null ? right : left)?.returnFocusTo?.el;
      const mine = (el: HTMLElement): { from: number; to: number } => {
        const r = el.getBoundingClientRect();
        return {
          from: r.left - box.left - current.current,
          to: r.right - box.left - current.current,
        };
      };
      // A button of the canvas's own tools (`overlay`, marked `data-no-pan`) is no thing in the scene: it pans nothing.
      const here =
        opener === undefined || !opener.isConnected || opener.closest('[data-no-pan]') !== null
          ? null
          : mine(opener);
      // The builders' corner (every target of the `group`) is kept in view with what was clicked while the two fit clear of the drawers.
      const group = Array.from(root.querySelectorAll<HTMLElement>('[data-pan-group]'));
      const crowd =
        group.length === 0
          ? null
          : (() => {
              const spans = group.map(mine);
              return {
                from: Math.min(...spans.map((x) => x.from)),
                to: Math.max(...spans.map((x) => x.to)),
              };
            })();
      const next = panWith(here, crowd, lo, hi);
      for (const plate of Array.from(root.querySelectorAll<HTMLElement>('.cv-plate-over'))) {
        if (plate.getAttribute('data-clipped') !== null) continue;
        if (plate.getAttribute('data-on-look') !== null) continue;
        if (plateIsCut(mine(plate), next, box.width)) plate.setAttribute('data-cut', 'yes');
        else plate.removeAttribute('data-cut');
      }
      setPan(next);
    };
    measure();
    // The scene draws its targets once it has its size, which can be after a drawer opened at the start: measure again as they appear.
    if (typeof MutationObserver === 'undefined') return undefined;
    const watch = new MutationObserver(measure);
    watch.observe(wrap, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
    };
  }, [enabled, left === null, right === null, left?.returnFocusTo, right?.returnFocusTo]);
  return pan;
}

export function PlaceCanvas({
  scene,
  below,
  left,
  right,
  label,
  pan: panEnabled = true,
  overlay,
  error,
  notice,
  onDismissError,
  caption,
  onDismissNotice,
}: {
  /**
   * The caption: one Nameplate (or a button around one) at the top centre of the scene, in a polite live region, laid over the stage like
   * `overlay` (a pan never moves it). The scene leaves its top row free for it. Absent: none.
   */
  caption?: ComponentChildren;
  /** The scene (a `SceneFrame` with its `CanvasTarget`s). Always mounted: a phone's page only hides it. */
  scene: ComponentChildren;
  /** What sits under the scene, in the view and never scrolled away (the shelf, the creature tray). */
  below?: ComponentChildren;
  /** The left drawer (collections and overviews); null: closed. */
  left: CanvasPanel | null;
  /** The right drawer (the thing that was clicked); null: closed. */
  right: CanvasPanel | null;
  /** The canvas's spoken name ("Forge"). */
  label: string;
  /** Pan the scene sideways when a drawer would cover what was clicked (default); false for a scene that scrolls on its own. */
  pan?: boolean;
  /**
   * The canvas's own buttons (a place's tools in a corner): laid over the stage but not part of the scene, so a pan never moves them
   * and they pan nothing. A drawer lies over them. Give the container `data-no-pan` on any button that opens a panel.
   */
  overlay?: ComponentChildren;
  /**
   * The server's last error, a line in the flow just above `below` (`.pc-error`): errors show in the flow under the scene or inside
   * the drawer (decision 2026-11-20), never behind a drawer. Null or absent: no line.
   */
  error?: string | null;
  /** A success or info line in the same place as `error` (`.pc-error`, a `ui/Alert` of level `info`), above the tray; `null`/absent: none. */
  notice?: string | null;
  /** Given: the notice line has an X that calls this. */
  onDismissNotice?: () => void;
  /** Given: the error line has an X that calls this (the place clears its error). */
  onDismissError?: () => void;
}) {
  const wide = useWide();
  const stage = useRef<HTMLDivElement | null>(null);
  const wrapper = useRef<HTMLDivElement | null>(null);
  const pan = useScenePan(
    wide && panEnabled,
    wide ? left : null,
    wide ? right : null,
    stage,
    wrapper,
  );
  const page = wide
    ? null
    : right !== null
      ? { panel: right, side: 'right' as const }
      : left !== null
        ? { panel: left, side: 'left' as const }
        : null;
  const lines = (
    <>
      {error !== undefined && error !== null && (
        <div class="pc-error">
          <Alert
            key={error}
            level="alert"
            {...(onDismissError === undefined ? {} : { onDismiss: onDismissError })}
          >
            {error}
          </Alert>
        </div>
      )}
      {notice !== undefined && notice !== null && (
        <div class="pc-error pc-notice">
          <Alert
            key={notice}
            level="info"
            {...(onDismissNotice === undefined ? {} : { onDismiss: onDismissNotice })}
          >
            {notice}
          </Alert>
        </div>
      )}
    </>
  );
  return (
    <div
      class="pc-root"
      role="group"
      aria-label={label}
      data-wide={wide ? 'yes' : 'no'}
      data-page={page === null ? undefined : 'yes'}
    >
      <div class="pc-view">
        <div class="pc-stage" ref={stage}>
          <div
            class="pc-main"
            ref={(el) => {
              wrapper.current = el;
              cssVars({ '--pan': `${String(pan)}px` })(el);
            }}
            data-pan={pan === 0 ? undefined : 'yes'}
          >
            {scene}
          </div>
          {overlay !== undefined && overlay !== null && (
            <div class="pc-overlay">
              <PanelOpenContext.Provider value={left !== null || right !== null}>
                {overlay}
              </PanelOpenContext.Provider>
            </div>
          )}
          {caption !== undefined && (
            <div class="pc-caption" role="status" aria-live="polite">
              {caption}
            </div>
          )}
          {wide && left !== null && <Drawer panel={left} side="left" />}
          {wide && right !== null && <Drawer panel={right} side="right" />}
        </div>
        {page === null ? lines : null}
        <div class="pc-below">{below}</div>
      </div>
      {page !== null && <Page panel={page.panel} side={page.side} lines={lines} />}
    </div>
  );
}

/**
 * One thing in the scene you can click: a real button over the scene at (`x`, `y`), `w` by `h` scene pixels, named for assistive
 * technology (`label` says what it is, who is there and what a click does). Its picture is the scene's own (drawn on the canvas or by
 * the caller's sprites); the button has no look but a focus ring, so it never covers the art. `slot` is the outline of something not
 * there yet: dashed, with its `children` (the price as icons) inside, and a click starts the step that adds it. `expanded` is true while
 * what it opened is open.
 */
export function CanvasTarget({
  g,
  x,
  y,
  w,
  h,
  label,
  onClick,
  expanded,
  disabled = false,
  slot = false,
  over = false,
  seat,
  group,
  z,
  plate,
  plateAt,
  plateX,
  plateMeta,
  plateShow = 'always',
  plateClamp,
  children,
}: {
  g: SceneGeometry;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  onClick: (opener: Opener) => void;
  expanded?: boolean;
  disabled?: boolean;
  slot?: boolean;
  /** A hand carrying a creature is over it: it takes a solid outline. */
  over?: boolean;
  /** A hand dropping a creature on this target finds it by this id (`seatAt`). */
  seat?: string;
  /** Targets of one group keep each other in view when a drawer would cover one of them (`CORNER_GROUP`: the builders' corner). */
  group?: string;
  /** Draw order among the scene's things (`depthOf`): a target is above the sprites it covers. */
  z?: number;
  /**
   * The thing's short name, the cue that it can be clicked, always shown under it.
   * Every clickable thing in an art scene has one; decoration has none and is not a target. Text only.
   */
  plate?: string;
  /** Where the plate sits, in scene pixels down from the target's top (default: under it). */
  plateAt?: number;
  /** How far the plate sits to the right of the target's middle, in scene pixels (negative: left); default centred. */
  plateX?: number;
  /** A creature's plate (the Bonfire): its level first, a gain ("+N") and an owner's name, as `ui/Nameplate` shows them. */
  plateMeta?: { level?: number; gain?: number; owner?: string };
  /**
   * `always` (default): the plate is shown all the time. `onLook`: only while the target is hovered, focused or expanded (selected), for
   * dense targets such as a room's furniture; the spoken name stays on the button either way.
   */
  plateShow?: 'always' | 'onLook';
  /**
   * A box in SCENE pixels (the same coordinates as `x` and `y`) the plate is kept inside: moved sideways just far enough to be whole,
   * and hidden when it cannot fit (a panned scene whose target is partly off screen). See `plate-clamp.ts`.
   */
  plateClamp?: ClampBox;
  children?: ComponentChildren;
}) {
  // The plate is the button's sibling, not its child: the target's own stacking level (`--z`) is the button's, so a plate paints above
  // every other target's art and hit pad (UX walker: "15 Cindle" under a neighbour's button).
  const nudge =
    plate !== undefined && plateClamp !== undefined
      ? clampPlate(
          plateExtentOf(
            { x, y, w, h },
            plate,
            g.s,
            plateAt ?? h,
            plateX ?? 0,
            plateMeta === undefined ? 0 : 5,
          ),
          plateClamp,
        )
      : { dx: 0, hidden: false };
  return (
    <At x={g.X(x)} y={g.Y(y)} hidden={false} class="cv-at" {...(z === undefined ? {} : { z })}>
      <button
        type="button"
        class={`cv-target${slot ? ' cv-slot' : ''}${over ? ' cv-over' : ''}`}
        aria-label={label}
        aria-expanded={expanded === undefined ? undefined : expanded}
        disabled={disabled}
        data-seat={seat}
        data-pan-group={group}
        ref={cssVars({ '--pw': `${String(w * g.s)}px`, '--ph': `${String(h * g.s)}px` })}
        onClick={(event) => {
          onClick(openerOf(event.currentTarget));
        }}
      >
        {children}
      </button>
      {plate !== undefined && (
        <span
          class="cv-plate cv-plate-over"
          aria-hidden="true"
          onClick={(event) => {
            const button = event.currentTarget.previousElementSibling;
            if (button instanceof HTMLButtonElement) button.click();
          }}
          data-on-look={plateShow === 'onLook' ? 'yes' : undefined}
          data-clipped={nudge.hidden ? 'yes' : undefined}
          ref={cssVars({
            '--py': `${String((plateAt ?? h) * g.s)}px`,
            '--plate-dx': `${String(((plateX ?? 0) + nudge.dx) * g.s)}px`,
          })}
        >
          <Nameplate
            size="sm"
            level={plateMeta?.level}
            gain={plateMeta?.gain}
            owner={plateMeta?.owner}
          >
            {plate === '' ? undefined : plate}
          </Nameplate>
        </span>
      )}
    </At>
  );
}

/** A creature at a seat, as its plate needs it. */
export interface SeatOccupant {
  name: string;
  level: number;
}

/**
 * A seat in a scene where a creature stands or can be put (a School seat, the Market's broker, a builders' helper spot, the Forge's next
 * anvil): a `CanvasTarget` that is the creature's own box when `occupant` is given (its name plate with its level), else the dashed
 * outline of a free seat with `emptyPlate` under it. `box` is where it is in scene pixels; `depthBox` (default `box`) is where the
 * creature's feet are for the draw order, when the outline is smaller than the creature. `seat` is the id a hand's drop finds it by.
 * `children` sit inside the outline (a price).
 */
export function SeatTarget({
  g,
  box,
  depthBox,
  occupant,
  emptyPlate,
  seat,
  over,
  labels,
  busy,
  onClick,
  expanded,
  group,
  plateAt,
  marker,
  children,
}: {
  g: SceneGeometry;
  box: { x: number; y: number; w: number; h: number };
  depthBox?: { x: number; y: number };
  /** Who sits here; absent: the seat is free. */
  occupant?: SeatOccupant | undefined;
  /** The plate of a free seat ("Seat", "Helper"). */
  emptyPlate: string;
  /** The id a drop finds the seat by (`data-seat`). */
  seat?: string;
  /** The id of the seat a hand carrying a creature is over, if any. */
  over?: string | null;
  /** The spoken name: one for a free seat, one for a taken one. */
  labels: { free: string; taken: string };
  busy?: boolean;
  onClick: (opener: Opener) => void;
  expanded?: boolean;
  group?: string;
  /** Where the plate sits, scene pixels down from the top (default: just under the box). */
  plateAt?: number;
  /**
   * The in-world mark of a free seat, a sprite by name drawn on the ground at the seat (`place-markers.ts`). Given: the free seat is
   * no dashed box (the marker is its look, the plate stays). Absent: the dashed box, as before.
   */
  marker?: SpotMarker;
  children?: ComponentChildren;
}) {
  const at = depthBox ?? box;
  const free = occupant === undefined;
  return (
    <>
      {free && marker !== undefined && (
        <SpotMarkerArt g={g} name={marker} box={box} hover={seat !== undefined && over === seat} />
      )}
      <CanvasTarget
        g={g}
        x={box.x}
        y={box.y}
        w={box.w}
        h={box.h}
        z={PLATES_Z + depthOf(at.x, at.y)}
        slot={free && marker === undefined}
        {...(seat === undefined ? {} : { seat, over: over === seat })}
        {...(group === undefined ? {} : { group })}
        {...(expanded === undefined ? {} : { expanded })}
        label={occupant === undefined ? labels.free : labels.taken}
        plate={occupant === undefined ? emptyPlate : occupant.name}
        {...(occupant === undefined ? {} : { plateMeta: { level: occupant.level } })}
        plateAt={plateAt ?? box.h + 1}
        disabled={busy === true}
        onClick={onClick}
      >
        {children}
      </CanvasTarget>
    </>
  );
}

/** The clear margin (px) between the corner's tools and the stage's edge: the tools' own `top` and `left`. */
const TOOLS_EDGE_PX = 6;

/** One of a canvas's own tool buttons: a hatch in a corner with its plate. */
export interface CanvasToolSpec {
  id: string;
  /** The spoken name ("Standings. Open"). */
  name: string;
  /** The button's picture (a `Glyph` or a `Pic`). */
  picture: ComponentChildren;
  /** The plate's short name, always shown under it. */
  label: string;
  /** What it opened is open. */
  expanded: boolean;
  /** A small count on the hatch (full packs); zero or absent: none. */
  count?: number;
  /** Something new waits behind it: the nav's attention pip (`nav-pip`) on the hatch, and ", new" in its spoken name. */
  isNew?: boolean;
  onOpen: (opener: Opener) => void;
}

/**
 * A canvas's own buttons in a corner of the stage (for `PlaceCanvas`'s `overlay`): `vy-hatch` buttons, each with its `ToolCue`, one
 * under another down the left edge (`column`), side by side (`row`) or in rows of `columns` (`grid`). Always `data-no-pan`: a tool is no thing in the scene, so
 * opening a drawer from it pans nothing.
 */
export function CanvasTools({
  tools,
  layout,
  columns,
  at = 'start',
  label = 'Tools',
  overflow,
  max,
  moreName = 'More tools',
}: {
  tools: readonly CanvasToolSpec[];
  /** `grid`: `columns` buttons per row (default 3), for many tools in one corner (a house's six: 3 by 2). */
  layout: 'column' | 'row' | 'grid';
  columns?: number;
  /**
   * Which top corner: `start` (left, default) or `end` (right). The tools lie over the scene, so a place whose scene is busy there
   * reserves a clear stretch of it (its layout leaves the corner empty) and puts the tools on that side.
   */
  at?: 'start' | 'end';
  /** The group's spoken name. */
  label?: string;
  /**
   * `more`: when the tools do not fit the edge they stand on (measured: the stage's height for a column or a grid, its width for a row),
   * the last ones go behind a "More" tool that opens them in the game's popover. Absent (default): every tool is drawn, as before.
   */
  overflow?: 'more';
  /**
   * At most this many buttons in the corner, "More" counting as one: with more tools than `max`, the first `max - 1` stay and the rest
   * go behind "More" (whatever `overflow` measures: the tighter of the two wins). For a place that knows its room.
   */
  max?: number;
  /** The spoken name of the More tool (its plate says "More"). */
  moreName?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const panelOpen = useContext(PanelOpenContext);
  // A drawer lies over the overlay (and its popover): it opens, the menu goes. A row's own pick shuts the menu first, so this only
  // acts for a panel opened some other way (the focus is the panel's by then, so the popover leaves it there).
  useEffect(() => {
    if (panelOpen) setMenu(false);
  }, [panelOpen]);

  // Measure how many buttons the edge holds, on mount and whenever the stage changes size.
  useLayoutEffect(() => {
    const el = box.current;
    const parent = el?.offsetParent;
    if (
      overflow !== 'more' ||
      el == null ||
      parent == null ||
      typeof getComputedStyle !== 'function'
    )
      return undefined;
    const measure = (): void => {
      const one = el.querySelector<HTMLElement>('.pc-tool');
      if (one === null) return;
      const look = getComputedStyle(el);
      const rowGap = Number.parseFloat(look.rowGap) || 0;
      const colGap = Number.parseFloat(look.columnGap) || 0;
      const downRoom = parent.clientHeight - el.offsetTop - TOOLS_EDGE_PX;
      const downSlots = slotsIn(downRoom, one.offsetHeight + rowGap);
      const acrossSlots = slotsIn(parent.clientWidth - 2 * TOOLS_EDGE_PX, one.offsetWidth + colGap);
      const cols = Math.max(1, columns ?? 3);
      setMeasured(
        layout === 'row'
          ? acrossSlots
          : layout === 'grid'
            ? downSlots === null
              ? null
              : downSlots * cols
            : downSlots,
      );
    };
    measure();
    const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    watcher?.observe(parent);
    window.addEventListener('resize', measure);
    return () => {
      watcher?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [overflow, layout, columns, at, tools.length]);

  const { shown, hidden } = splitTools(tools, tighter(max, overflow === 'more' ? measured : null));
  const anyNew = hidden.some((tool) => tool.isNew === true);
  const hiddenCount = hidden.reduce((sum, tool) => sum + Math.max(0, tool.count ?? 0), 0);
  // A menu with nothing behind it is shut (the stage grew, or the tools changed).
  const menuOpen = menu && hidden.length > 0;
  const button = (tool: CanvasToolSpec) => (
    <button
      key={tool.id}
      type="button"
      class="vy-hatch pc-tool"
      aria-label={tool.isNew === true ? `${tool.name}, new` : tool.name}
      aria-expanded={tool.expanded}
      onClick={(event) => {
        tool.onOpen(openerOf(event.currentTarget));
      }}
    >
      {tool.picture}
      <ToolCue name={tool.label} />
      {tool.count !== undefined && tool.count > 0 && (
        <span class="vy-hatch-count pix" aria-hidden="true">
          {tool.count}
        </span>
      )}
      {tool.isNew === true && <span class="nav-pip" aria-hidden="true" />}
    </button>
  );
  return (
    <div
      class={`pc-tools${layout === 'row' ? ' pc-tools-row' : ''}${layout === 'grid' ? ' pc-tools-grid' : ''}`}
      ref={(el) => {
        box.current = el;
        cssVars(layout === 'grid' ? { '--tool-cols': String(Math.max(1, columns ?? 3)) } : {})(el);
      }}
      role="group"
      aria-label={label}
      data-no-pan="yes"
      data-at={at === 'end' ? 'end' : undefined}
    >
      {shown.map(button)}
      {hidden.length > 0 && (
        <button
          type="button"
          class="vy-hatch pc-tool pc-tool-more"
          ref={moreButton}
          aria-label={anyNew ? `${moreName}, new` : moreName}
          {...popupProps(menuOpen)}
          onClick={() => {
            setMenu((open) => !open);
          }}
        >
          <Glyph id="more" scale={2} />
          <ToolCue name="More" />
          {hiddenCount > 0 && (
            <span class="vy-hatch-count pix" aria-hidden="true">
              {hiddenCount}
            </span>
          )}
          {anyNew && <span class="nav-pip" aria-hidden="true" />}
        </button>
      )}
      {menuOpen && (
        <Popover
          anchor={() => moreButton.current}
          label={moreName}
          layer="page"
          size="compact"
          class="pc-more"
          onClose={() => {
            setMenu(false);
          }}
        >
          <div class="pop-stack pc-more-list">
            {hidden.map((tool) => (
              <button
                key={tool.id}
                type="button"
                class="pop-action pc-more-row"
                aria-label={tool.isNew === true ? `${tool.name}, new` : tool.name}
                aria-expanded={tool.expanded}
                onClick={() => {
                  setMenu(false);
                  // What it opens returns focus to the More button: the row is gone by then.
                  tool.onOpen(openerOf(moreButton.current ?? document.body));
                }}
              >
                <span class="pc-more-pic" aria-hidden="true">
                  {tool.picture}
                </span>
                <span class="pc-more-name">{tool.label}</span>
                {tool.count !== undefined && tool.count > 0 && (
                  <span class="pc-more-count pix" aria-hidden="true">
                    {tool.count}
                  </span>
                )}
                {tool.isNew === true && <span class="nav-pip inline" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </Popover>
      )}
    </div>
  );
}
