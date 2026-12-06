/**
 * The visitor's stall as a canvas (`VisitorCanvas.tsx`; the rule is "A place is a canvas" in `ux-patterns.md`): his stall in its meadow
 * fills the view, and everything is done by clicking something in it. The scene's main thing is the stall (he has no building project,
 * so no builders' corner). Here: the visitor himself (the reroll) and the week's blueprint on the counter (the purchase). Away: the
 * shuttered stall and its sign, which says he is back Thursday. Where the stall stands and the pixel scale are the shared solver's
 * (`place-layout.ts`, given `visitorFit`); the ground is the shared one (`placeGround`: grass to every edge, the valley's sky above it,
 * the edges dressed, the trees). Pure: the scene's size goes in, placements and boxes come out. The week's blueprint lies on the
 * counter only while it is for sale (not once bought, not while he is away).
 */
import { lowerMeadow } from './lower-meadow';
import { PLATE_ROW_PX } from './place-plates';
import { placeLayout, type PlaceFit } from './place-layout';
import { artSize, placeGround } from './place-scene';
import type { SceneGeometry } from './SceneFrame';
import { propArt } from './place-prop-art';
import { glowSprite, visitorName } from './valley-places';
import type { Placement } from './valley-art';

/** The stall's art size (the open one and the shuttered one are the same size). */
export const STALL = artSize(visitorName(true));

/** A thing in the scene you can click, in art pixels from the stall's top-left. */
export interface StallTarget {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The visitor, standing left of his stall: a click is the reroll. */
export const VISITOR_BOX: StallTarget = { x: 3, y: 7, w: 19, h: 34 };
/**
 * The week's blueprint, lying on the counter: the prop's bottom row is on stall row 29, the row above the counter top (the first orange
 * row, 30; the Art notes say 46 and 47 for a taller sprite than the stall is, 48 rows), x 33 to 48, clear of the stall's edges at 27 and
 * 54. The prop's own box; a click is the purchase.
 */
export const BLUEPRINT_BOX: StallTarget = { x: 33, y: 20, w: 16, h: 10 };
/** The shuttered stall's sign, on the right: a click reads it. */
export const SIGN_BOX: StallTarget = { x: 47, y: 13, w: 12, h: 15 };

/**
 * The stall's working area for the shared solver (`place-layout.ts`): the art alone, the plates under it and a little grass. He has no
 * building project, so no corner; the top clear zone and the horizon are the shared ones. The one thing this place says.
 */
export const visitorFit: PlaceFit = {
  corner: false,
  area: {
    left: 0,
    right: STALL.width,
    narrow: STALL.width,
    frontFeet: STALL.height,
    art: STALL,
    under: (s) => Math.ceil(PLATE_ROW_PX / s) + 1,
  },
};

/** The scene: the shared ground (`placeGround`), the stall (open or shuttered) and, while it is for sale, the blueprint on its counter. */
export function visitorSceneDraw(here: boolean, blueprintForSale: boolean) {
  return (g: SceneGeometry): Placement[] => {
    const lay = placeLayout(g, visitorFit);
    const { box } = lay;
    return [
      ...placeGround(g, lay, { trees: 'art' }),
      ...lowerMeadow(g, lay, box.y + STALL.height + Math.ceil(PLATE_ROW_PX / g.s)),
      { sprite: glowSprite(visitorName(here)), x: box.x, y: box.y },
      ...(here && blueprintForSale
        ? [
            {
              sprite: propArt('visitorBlueprint'),
              x: box.x + BLUEPRINT_BOX.x,
              y: box.y + BLUEPRINT_BOX.y,
            },
          ]
        : []),
    ];
  };
}
