/**
 * The Bonfire's scene as a canvas (`BonfireCanvas.tsx`; the rule is "A place is a canvas" in `ux-patterns.md`): the fire in its meadow
 * with the creatures resting round it, and, while the hearth has a project being built, the builders' corner (`builders-corner.ts`)
 * clearly apart from it. Pure: the scene's size goes in, scale, placements and boxes come out. The layout (scale, where the art and the
 * corner stand) is the one solver of `place-layout.ts`; the Bonfire says only its working area here (`bonfireFit`): the seats round the
 * fire (a creature is 16 wide; the front seat's plate and the "+N more" button under it are kept room for). The ground (grass, the
 * shared horizon, the dressing at the edges of a wide window, the trees round the ring) is `place-scene.ts`'s `placeGround`.
 */
import type { SceneGeometry } from './SceneFrame';
import { FIRE_BOX, GRAND_BOX, MORE_CSS } from './bonfire-cast';
import { cornerPlacements, type Pile } from './builders-corner';
import { PLATE_ROW_PX } from './place-plates';
import { SCALE, placeLayout, type PlaceFit, type PlaceLayout, type WorkArea } from './place-layout';
import { groundBlocks, placeGround } from './place-scene';
import { scaffoldFor } from './scaffold';
import { glowSprite, type MapName } from './valley-places';
import type { Placement, Rect } from './valley-art';

/**
 * Still imported by the Market, the School and the visitor's stall until they move onto `place-layout.ts` and `place-scene.ts` (wave 2):
 * delete these when the last of them has.
 */
export { CLUSTER_PAD, edgeDressing } from './place-scene';
export type { CornerMode } from './place-layout';
export const SCALE_MIN = SCALE.min;
export const SCALE_MAX = SCALE.max;

/** Scene pixels under the front seat's feet that its plate and the "+N more" button take at scale `s`. */
const underFront = (s: number): number => Math.ceil((PLATE_ROW_PX + MORE_CSS) / s);

/**
 * The seats' ring round the fire, in art pixels from its top-left: the creatures' sides and the front seat's feet. `narrow` is the
 * width a window must at least show (the grand hearth's front three seats; the seats at its sides come with a wider window).
 */
const AREA: WorkArea = {
  left: -4,
  right: 60,
  narrow: 64,
  frontFeet: 80,
  under: underFront,
  art: FIRE_BOX,
};
/** The grand hearth's inner seats (the two behind it and at the lamps come with a wider window). */
const AREA_GRAND: WorkArea = {
  left: -26,
  right: 90,
  narrow: 68,
  frontFeet: 74,
  under: underFront,
  art: GRAND_BOX,
};

/** What the Bonfire tells the shared solver: its working area, and whether a builders' corner stands. */
export function bonfireFit(grand: boolean, corner: boolean): PlaceFit {
  return { area: grand ? AREA_GRAND : AREA, corner };
}

/**
 * The scene: the shared ground (trees stood just outside the seats' ring: the grand hearth's outer seats reach 26 pixels past its
 * art), the fire (`art`: the fire or the grand hearth at the place's level) with the scaffolding rising round it as its project fills
 * (`steps`, V-COM-6; 0 for none), and the builders' corner (its pile of materials as `corner` says) while there is one.
 */
export function bonfireSceneDraw(art: MapName, steps: number, corner: Pile | null) {
  const fit = bonfireFit(art === 'bonfire-grand', corner !== null);
  return (g: SceneGeometry): Placement[] => {
    const lay = placeLayout(g, fit);
    const { box } = lay;
    return [
      ...placeGround(g, lay, { trees: 'ring' }),
      ...(lay.corner === null
        ? []
        : cornerPlacements(
            lay.corner.x,
            lay.corner.y,
            corner ?? { material: 'timber', size: 's' },
          )),
      { sprite: glowSprite(art), x: box.x, y: box.y },
      ...(steps === 0 ? [] : [{ sprite: scaffoldFor(art, steps), x: box.x, y: box.y }]),
    ];
  };
}

/**
 * The fire's own target in art pixels from its top-left: the flames and the stones, which the seats round it leave free. A tap on
 * it opens the hearth's project board (only while there is no builders' corner: the table is the way in then).
 */
export function fireTarget(grand: boolean): { x: number; y: number; w: number; h: number } {
  return grand ? { x: 18, y: 14, w: 28, h: 26 } : { x: 14, y: 14, w: 28, h: 26 };
}

/**
 * What a creature may not stand over: the shared ground's trees and dressing, the fire's flames and stones, and the builders' corner
 * (with its helper spot). Boxes in scene pixels.
 */
export function bonfireBlocks(
  g: Pick<SceneGeometry, 'W' | 'H'>,
  lay: PlaceLayout,
  grand: boolean,
): Rect[] {
  const { box } = lay;
  const fire = fireTarget(grand);
  return groundBlocks(g, lay, {
    trees: 'ring',
    solids: [{ x: box.x + fire.x, y: box.y + fire.y, width: fire.w, height: fire.h }],
  });
}
