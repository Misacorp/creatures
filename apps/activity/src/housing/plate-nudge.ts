/**
 * Name plates that run off the edge of what can be seen (the cutaway pans inside its stage, so a plate near the edge is cut:
 * "Workbenc"). Each plate is moved inward, along x, by just enough to be whole inside the view with a small margin (`--nudge`, used
 * by `house-canvas.css`). The Forge's plates never meet an edge (its scene fits); this is the same cue for a scene that pans.
 *
 * What can be seen is the scene's box, the stage's, and what the drawers leave of them (`visibleSpan`): a drawer lies over the scene, so
 * a plate under its edge is as cut as one at the scene's own edge.
 */

import { panFor } from '../valley/PlaceCanvas';

/** How much of a thing (CSS px, across) must be in sight for its plate to be shown (a tap target is 32 px; less is a sliver). */
const MIN_SEEN = 16;

/** How far (CSS px) a plate `from`..`to` must move to sit inside `box` with `margin` to spare; 0 when it already does or cannot. */
export function nudgeFor(
  plate: { from: number; to: number },
  box: { from: number; to: number },
  margin = 4,
): number {
  if (plate.to - plate.from > box.to - box.from - 2 * margin) return 0;
  if (plate.from < box.from + margin) return box.from + margin - plate.from;
  if (plate.to > box.to - margin) return box.to - margin - plate.to;
  return 0;
}

/**
 * The part of the scene `view` that is in sight: inside the stage that clips it, and clear of the left drawer's right edge (`left`) and
 * the right drawer's left edge (`right`). All in the same x. `stage` and the drawer edges are absent when the scene has none.
 */
export function visibleSpan(
  view: { from: number; to: number },
  stage: { from: number; to: number } | null,
  left: number | null,
  right: number | null,
): { from: number; to: number } {
  let from = view.from;
  let to = view.to;
  if (stage !== null) {
    from = Math.max(from, stage.from);
    to = Math.min(to, stage.to);
  }
  if (left !== null) from = Math.max(from, left);
  if (right !== null) to = Math.min(to, right);
  return { from, to: Math.max(from, to) };
}

/**
 * How far (CSS px) a room's plate `plate` must go up to clear the plate `over` that lies on it, so both can be read, or null when it
 * would leave the room (`room`, with `margin`). A plate that is not covered stays (0).
 */
export function liftFor(
  plate: { top: number; bottom: number },
  over: { top: number; bottom: number },
  room: { top: number; bottom: number },
  margin = 2,
): number | null {
  const lift = plate.bottom - over.top + margin;
  if (lift <= 0) return 0;
  return plate.top - lift < room.top + margin ? null : lift;
}

/** How far the pan (`PlaceCanvas`) still has to go: its target less where it is now (CSS px). The plates settle by this much. */
function panLeft(view: HTMLElement): number {
  const main = view.closest<HTMLElement>('.pc-main');
  if (main === null) return 0;
  const target = Number.parseFloat(main.style.getPropertyValue('--pan')) || 0;
  const now = /^matrix\(([^)]*)\)$/.exec(getComputedStyle(main).transform);
  const parts = now?.[1]?.split(',') ?? [];
  const current = Number.parseFloat(parts[4] ?? '0') || 0;
  return target - current;
}

/** What of the scene is in sight, in the x the plates will have once the pan has settled. */
function sightOf(view: HTMLElement, settle: number): { from: number; to: number } {
  const box = view.getBoundingClientRect();
  const stage = view.closest<HTMLElement>('.pc-stage');
  const s = stage?.getBoundingClientRect();
  const left = stage?.querySelector<HTMLElement>(':scope > .pc-left')?.getBoundingClientRect();
  const right = stage?.querySelector<HTMLElement>(':scope > .pc-right')?.getBoundingClientRect();
  return visibleSpan(
    { from: box.left + settle, to: box.right + settle },
    s === undefined ? null : { from: s.left, to: s.right },
    left === undefined ? null : left.right,
    right === undefined ? null : right.left,
  );
}

/**
 * Where a plate `plate` goes in `sight`: how far to move it, and whether it is left out. `owner` is the thing it names (the button it
 * hangs on). A plate inside a big thing (`inside`, a room's) stays inside the part of its owner that is in sight, and is left out when
 * that part is too narrow to hold it whole. Any other plate is left out when only a sliver of its owner is in sight (`MIN_SEEN`), so
 * it is not dragged to the edge for a thing that is not there; and when it is wider than what is in sight.
 */
export function plateShift(
  plate: { from: number; to: number },
  sight: { from: number; to: number },
  owner: { from: number; to: number } | null,
  inside: boolean,
): { shift: number; out: boolean } {
  let room = sight;
  if (inside && owner !== null) {
    room = { from: Math.max(sight.from, owner.from), to: Math.min(sight.to, owner.to) };
  }
  const seen = owner === null ? 0 : Math.min(owner.to, sight.to) - Math.max(owner.from, sight.from);
  const fits = plate.to - plate.from <= room.to - room.from - 8 && (inside || seen >= MIN_SEEN);
  return { shift: fits ? nudgeFor(plate, room) : 0, out: !fits };
}

/**
 * Sets `--nudge` on every plate in `view` so each is whole in what is in sight. Measured with the plates' own nudge taken out, and where
 * the pan is going, so the plates do not jump when it ends. A plate that sits inside a big thing (a room's, `cv-plate-in`) stays inside
 * the part of that thing that is in sight, and is hidden (`data-out`) when that part is too narrow to hold it whole, so the plates
 * of two half-seen neighbours never run together. A plate of a thing of which only a sliver is in sight is hidden too, not dragged to the edge.
 */
export function nudgePlates(view: HTMLElement): void {
  const settle = panLeft(view);
  const sight = sightOf(view, settle);
  for (const plate of Array.from(view.querySelectorAll<HTMLElement>('.cv-plate'))) {
    const was = Number.parseFloat(plate.style.getPropertyValue('--nudge')) || 0;
    const r = plate.getBoundingClientRect();
    const mine = { from: r.left - was + settle, to: r.right - was + settle };
    const owner = plate.parentElement?.getBoundingClientRect();
    const inside = plate.classList.contains('cv-plate-in');
    const { shift, out } = plateShift(
      mine,
      sight,
      owner === undefined ? null : { from: owner.left + settle, to: owner.right + settle },
      inside,
    );
    if (shift !== was) plate.style.setProperty('--nudge', `${String(shift)}px`);
    if (out) plate.setAttribute('data-out', 'yes');
    else plate.removeAttribute('data-out');
  }
  // A plate inside a big thing (a room) that a plate of a smaller thing covers goes up, clear of it, while the room has the height; else
  // it is left out: the smaller thing is the one that is hard to name by its place, and the room's name is still its button's.
  const plates = Array.from(view.querySelectorAll<HTMLElement>('.cv-plate'));
  const outer = plates
    .filter((p) => !p.classList.contains('cv-plate-in') && !p.hasAttribute('data-out'))
    .map((p) => p.getBoundingClientRect());
  for (const plate of plates) {
    if (!plate.classList.contains('cv-plate-in') || plate.hasAttribute('data-out')) {
      plate.style.removeProperty('--lift');
      continue;
    }
    const was = Number.parseFloat(plate.style.getPropertyValue('--lift')) || 0;
    const r = plate.getBoundingClientRect();
    // Where it would be without a lift.
    const a = { left: r.left, right: r.right, top: r.top + was, bottom: r.bottom + was };
    const room = plate.parentElement?.getBoundingClientRect();
    const hits = (top: number, bottom: number): DOMRect[] =>
      outer.filter(
        (b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
          Math.min(bottom, b.bottom) - Math.max(top, b.top) > 0.5,
      );
    const first = hits(a.top, a.bottom).sort((x, y) => x.top - y.top)[0];
    let lift: number | null = 0;
    if (first !== undefined) {
      lift =
        room === undefined
          ? null
          : liftFor(
              { top: a.top, bottom: a.bottom },
              { top: first.top, bottom: first.bottom },
              { top: room.top, bottom: room.bottom },
            );
      if (lift !== null && lift > 0 && hits(a.top - lift, a.bottom - lift).length > 0) lift = null;
    }
    if (lift === null) {
      plate.setAttribute('data-out', 'yes');
      plate.style.removeProperty('--lift');
    } else if (lift !== was) {
      plate.style.setProperty('--lift', `${String(lift)}px`);
    }
  }
}

/**
 * The scroll position that brings a thing `target` (x, any frame) into the clear span `span` between the drawers, moving as little as
 * it takes (`panFor`, the shared rule: the scene moves the other way) and never past the scene's ends (`0` to `max`), so the scene always
 * fills the stage and no band of nothing appears beside it. A thing the scene is too short to scroll to stays where the end leaves it.
 */
export function scrollToClear(
  target: { from: number; to: number },
  span: { from: number; to: number },
  scrollLeft: number,
  max: number,
  margin = 12,
): number {
  const pan = panFor(target.from, target.to, span.from, span.to, margin);
  return Math.min(Math.max(0, scrollLeft - pan), Math.max(0, max));
}

/**
 * Scrolls `view` (the cutaway's own scroller) so the thing a drawer belongs to (`opener`, with its plate) is clear of the drawers. The
 * drawers lie over the scene and never move it. An opener that is not in the scene (a tool button) is left alone.
 */
export function bringIntoSight(view: HTMLElement, opener: HTMLElement | null): void {
  const stage = view.closest<HTMLElement>('.pc-stage');
  if (stage === null) return;
  const box = stage.getBoundingClientRect();
  const left = stage.querySelector<HTMLElement>(':scope > .pc-left');
  const right = stage.querySelector<HTMLElement>(':scope > .pc-right');
  // The scene may scroll until its right end meets the right drawer's left edge (`--reach-r`, `house-canvas.css`): what the drawer
  // covers is empty room past the scene's end, never a band between them.
  const reach = right === null ? 0 : Math.max(0, box.right - right.getBoundingClientRect().left);
  if (view.style.getPropertyValue('--reach-r') !== `${String(reach)}px`) {
    view.style.setProperty('--reach-r', `${String(reach)}px`);
  }
  if (opener === null || !opener.isConnected || !view.contains(opener)) return;
  const span = {
    from: left === null ? box.left : left.getBoundingClientRect().right,
    to: right === null ? box.right : right.getBoundingClientRect().left,
  };
  const r = opener.getBoundingClientRect();
  const plateEl = opener.querySelector<HTMLElement>('.cv-plate');
  const plate = plateEl?.getBoundingClientRect();
  const nudge = Number.parseFloat(plateEl?.style.getPropertyValue('--nudge') ?? '0') || 0;
  const from = Math.min(r.left, plate === undefined ? r.left : plate.left - nudge);
  const to = Math.max(r.right, plate === undefined ? r.right : plate.right - nudge);
  const next = scrollToClear(
    { from, to },
    span,
    view.scrollLeft,
    view.scrollWidth - view.clientWidth,
  );
  if (next !== view.scrollLeft) view.scrollLeft = next;
}
