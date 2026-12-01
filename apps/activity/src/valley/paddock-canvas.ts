/**
 * The Paddock's scene as a canvas (`PaddockCanvas.tsx`; the rule is "A place is a canvas" in `ux-patterns.md`): the yard fills the window
 * and the creatures at home roam in it, each one a tap. The gate (the open side at the bottom right of the rails) is where the newcomers
 * wait, one tap for all of them, and, while the Paddock has a project being built, the builders' corner (`builders-corner.ts`) stands
 * clearly apart from the yard. Pure: the scene's size goes in, scale, placements and boxes come out. The layout (scale, where the art and
 * the corner stand) is the one solver of `place-layout.ts` and the ground (shared horizon, trees, dressing) is `place-scene.ts`'s
 * `placeGround`, as at the fire; the Paddock says only its working area (`paddockFit`).
 *
 * The working area, in art pixels from the paddock art's top-left: a little meadow left of the rails, the rails, the gate's newcomers
 * on their right and the front row's plates and the "Creatures" sign under it. The yard the creatures roam (`yardFor`) is the working
 * area's ground: below the horizon, inside the trees that stand just outside it, down to the sign.
 */
import type { Creature, ValleyVisit } from '../api';
import { destinationName } from '../trip-view';
import type { SceneGeometry } from './SceneFrame';
import { buildName } from './commons-view';
import { isAtHome, isHelping, isScouting, isSmithing, isTrading } from './tray-state';
import { communalDrop, cornerPlacements, type Pile } from './builders-corner';
import { CREATURE_PX } from './place-cast';
import { propArt, propSize } from './place-prop-art';
import { PLATE_ROW_PX, standBounds } from './place-plates';
import { groundArea } from './place-ground';
import { placeLayout, type PlaceFit, type PlaceLayout } from './place-layout';
import { artSize, groundBlocks, placeGround } from './place-scene';
import { scaffoldFor } from './scaffold';
import { crowdSlots } from './valley-logic';
import { glowSprite } from './valley-places';
import type { Placement, Rect } from './valley-art';

/**
 * Which way the Paddock is laid out (Misa's call, 2026-11-15, kept as one switch): `'A'` has the creature row under the scene (the shared
 * `Tray`, as every other place has) and the roamers spread over the whole meadow; `'B'` has no row, the roamers alone fill the meadow
 * (the yard is the row). Flip it here, nowhere else.
 */
export const PADDOCK_VARIATION = 'A' as 'A' | 'B';

/**
 * The Paddock's left drawer (U22, a taste call that is Misa's, audit 2026-11-30): `A`, the list of everyone, built as the Bonfire's is
 * (`EveryoneList`: picture, name, level and where it is; a tap opens its card in the right drawer); `B`, as it was, the whole Creatures
 * page (`Collection`: find, sort, the catches and every creature's page). One switch for the drawer.
 */
export type PaddockEveryone = 'A' | 'B';
export const PADDOCK_EVERYONE = 'A' as PaddockEveryone;

/** Whether the Paddock shows the creature row under its scene (variation A). */
export const PADDOCK_HAS_ROW = PADDOCK_VARIATION === 'A';

/** Scene pixels the corner stands under the working area (the solver's own gap). */
const GAP_BELOW = 2;

/** How many newcomers wait drawn at the gate, at most (the gate's drawer has all of them). */
export const MAX_AT_GATE = 2;

/** The paddock's art: its size in its own pixels. */
const art = (): { width: number; height: number } => artSize('paddock');

/** Where the newcomers wait, from the art's top-left: the open side at the bottom right of the rails, one below the other. */
export function gateSpots(count: number): { x: number; y: number }[] {
  const a = art();
  return Array.from({ length: Math.min(count, MAX_AT_GATE) }, (_, i) => ({
    x: a.width - 2,
    y: a.height - 22 + i * CREATURE_PX,
  }));
}

/** The gate's tap, from the art's top-left: the newcomers' column and the post by it (always two seats high, so it never jumps). */
export function gateTarget(): { x: number; y: number; w: number; h: number } {
  const a = art();
  return { x: a.width - 4, y: a.height - 24, w: CREATURE_PX + 4, h: CREATURE_PX * MAX_AT_GATE + 4 };
}

/**
 * The yard's gate sign (the art library's `paddock-gate-sign`, Misa's pick C, the arched gate top: 16x16, base row 15): the object the
 * "Creatures" button is. It stands centred under the meadow, under its front row's plates, and its whole box is the button, the plate
 * ("Creatures", or "+N more") under it.
 */
export const SIGN_SIZE = propSize('paddockGateSign');

/** Scene pixels under the front row's feet that its plates, the sign and the sign's plate take at scale `s`. */
export const underFront = (s: number): number =>
  Math.ceil(PLATE_ROW_PX / s) + 1 + SIGN_SIZE.height + Math.ceil(PLATE_ROW_PX / s) + 2;

/**
 * The working area round the art, in art pixels from its top-left: a little meadow left of the rails, the rails, and the gate's
 * newcomers at their right (a creature's width past the gate's x). `narrow` is the rails with the gate: what a phone must show.
 */
export function paddockFit(corner: boolean): PlaceFit {
  const a = art();
  const left = -8;
  const right = a.width - 2 + CREATURE_PX;
  return {
    corner,
    area: {
      left,
      right,
      narrow: right - left,
      frontFeet: 8 + 46 + CREATURE_PX,
      art: a,
      under: underFront,
    },
  };
}

/** The layout of the Paddock's scene: the shared solver with the Paddock's working area. */
export function paddockLayout(
  g: Pick<SceneGeometry, 'W' | 'H' | 'cx' | 's'>,
  corner: boolean,
): PlaceLayout {
  return placeLayout(g, paddockFit(corner));
}

type YardLayout = Pick<PlaceLayout, 'mode' | 'ring' | 'corner' | 'horizon' | 'box'>;

/**
 * The art row under the rails' lowest visible row (the fence art is 64 x 51; its lowest rail ends on row 37): a creature whose top is on
 * this row or lower stands wholly on open ground in front of the rails, never over them.
 */
const RAILS_END_ROW = 38;

/**
 * The yard the creatures roam, in scene pixels (the top-left a creature may stand at): the working area's width (the trees stand just
 * outside it), from the ground (`groundArea`: never above the horizon) down to the row the "Creatures" sign stands under, so a taller
 * window's meadow is for the creatures. With the corner beside the yard the yard ends a sprite short of it; with the corner under it
 * the yard ends above it. `stop` cuts the yard short (a sprite short of the gate where newcomers wait).
 */
export function yardFor(
  g: Pick<SceneGeometry, 'W' | 'H' | 's' | 'top'>,
  lay: YardLayout,
  stop: number = Infinity,
): Rect {
  const bounds = standBounds(g);
  const ground = groundArea(g, lay.horizon);
  // The pen's open ground is the meadow in front of its rails: the whole creature starts under the lowest rail, never over a rail.
  const open = lay.box.y + RAILS_END_ROW;
  const top = Math.max(ground.y, open);
  const floor =
    (lay.mode === 'below' && lay.corner !== null ? lay.corner.y - GAP_BELOW : g.H - 2) -
    underFront(g.s);
  const x = Math.max(bounds.x, lay.ring.left);
  const right = Math.min(bounds.x + bounds.width, lay.ring.right - CREATURE_PX + 1, stop);
  return {
    x,
    y: top,
    width: Math.max(1, right - x),
    height: Math.max(1, floor - CREATURE_PX - top),
  };
}

/** How many creatures fit in `yard` a plate's gap apart: the others are "+N more". */
export function yardFits(yard: Rect, gap: { x: number; y: number }): number {
  return crowdSlots(yard, gap).length;
}

/** The gate sign's top-left and size in scene pixels: centred under the working area, under the yard's front row and its plates. */
export function signBox(
  g: Pick<SceneGeometry, 'W' | 'H' | 's' | 'top'>,
  lay: YardLayout,
): { x: number; y: number; w: number; h: number } {
  const yard = yardFor(g, lay);
  const middle = lay.ring.left + Math.floor((lay.ring.right - lay.ring.left) / 2);
  return {
    x: middle - Math.floor(SIGN_SIZE.width / 2),
    y: yard.y + yard.height + CREATURE_PX + Math.ceil(PLATE_ROW_PX / g.s) + 1,
    w: SIGN_SIZE.width,
    h: SIGN_SIZE.height,
  };
}

/** What a creature may not stand over in the Paddock: the shared ground's trees and dressing, the corner, and the gate sign. */
export function paddockBlocks(
  g: Pick<SceneGeometry, 'W' | 'H' | 's' | 'top'>,
  lay: PlaceLayout,
): Rect[] {
  const sign = signBox(g, lay);
  return groundBlocks(g, lay, {
    trees: 'ring',
    solids: [{ x: sign.x, y: sign.y, width: sign.w, height: sign.h }],
  });
}

/**
 * The scene: the shared ground, the paddock's art with the scaffolding rising round it as its project fills (`steps`, V-COM-6; 0 for
 * none), the gate sign under the meadow and the builders' corner (its pile as `corner` says) while there is one.
 */
export function paddockSceneDraw(steps: number, corner: Pile | null) {
  return (g: SceneGeometry): Placement[] => {
    const lay = paddockLayout(g, corner !== null);
    const { box } = lay;
    const sign = signBox(g, lay);
    return [
      ...placeGround(g, lay, { trees: 'ring' }),
      ...(lay.corner === null
        ? []
        : cornerPlacements(
            lay.corner.x,
            lay.corner.y,
            corner ?? { material: 'timber', size: 's' },
          )),
      { sprite: propArt('paddockGateSign'), x: sign.x, y: sign.y },
      { sprite: glowSprite('paddock'), x: box.x, y: box.y },
      ...(steps === 0 ? [] : [{ sprite: scaffoldFor('paddock', steps), x: box.x, y: box.y }]),
    ];
  };
}

/**
 * The player's creatures that roam the yard: at home, not at a seat (a scout's, an anvil, the broker's, a communal one) and not at the
 * School's bench (`studying`), the same ones the valley map shows wandering, the Paddock's helper (`helperId`, at the corner) left out.
 */
export function roamersOf(
  creatures: readonly Creature[],
  visit: ValleyVisit,
  helperId: string | null,
  studying: ReadonlySet<string> = new Set(),
): Creature[] {
  return creatures.filter(
    (c) =>
      isAtHome(c) &&
      c.id !== helperId &&
      !studying.has(c.id) &&
      !isScouting(c, visit) &&
      !isSmithing(c, visit) &&
      !isHelping(c, visit) &&
      !isTrading(c, visit),
  );
}

/** The yard's drop id: a hand lets a creature go anywhere over the scene (not under a drawer) and it comes home. */
export const YARD_DROP = 'yard';

/** What a creature of the tray, dropped on `dropId`, means in the Paddock. */
export type PaddockDrop =
  { kind: 'help' } | { kind: 'home'; place: string } | { kind: 'none'; cancelled: boolean };

/**
 * The drop's meaning: on the helper spot (`communal:paddock`) a creature is posted as the helper (the old yard rule took the spot for
 * part of the yard and sent the creature home); into the yard a creature posted at a place's builders' seat comes home.
 */
export function paddockDrop(
  creatureId: string,
  dropId: string | null,
  helperId: string | null,
  communal: readonly { place: string; creatureId: string | null }[],
): PaddockDrop {
  if (dropId === communalDrop('paddock')) {
    return creatureId === helperId ? { kind: 'none', cancelled: false } : { kind: 'help' };
  }
  if (dropId !== YARD_DROP) return { kind: 'none', cancelled: true };
  const posted = communal.find((c) => c.creatureId === creatureId);
  return posted === undefined
    ? { kind: 'none', cancelled: false }
    : { kind: 'home', place: posted.place };
}

/** Where a creature is, in a few words, for its drawer ("At home in the Paddock", "Scouting at the Cave"). */
export function whereLine(c: Creature, visit: ValleyVisit, studying: ReadonlySet<string>): string {
  const posted = visit.commons?.communal.find((s) => s.creatureId === c.id);
  if (posted !== undefined) return `Helping build ${buildName(posted.place)}`;
  if (isScouting(c, visit)) {
    const seat = visit.seats.find((s) => s.creatureId === c.id);
    return seat === undefined ? 'Scouting' : `Scouting at ${destinationName(seat.destination)}`;
  }
  if (isSmithing(c, visit)) return 'Smithing at the Forge';
  if (isTrading(c, visit)) return 'Trading at the Market';
  if (isHelping(c, visit)) return 'Helping build a place';
  if (studying.has(c.id)) return 'At the School';
  if (!isAtHome(c)) return 'Away';
  return 'At home in the Paddock';
}
