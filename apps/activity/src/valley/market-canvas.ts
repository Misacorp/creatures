/**
 * The Market's scene as a canvas (`MarketCanvas.tsx`; the rule is "A place is a canvas" in `ux-patterns.md`): the shard stall in its
 * meadow with the broker standing in front of it, and, while the Market's project is being built, the builders' corner
 * (`builders-corner.ts`) clearly apart from it. Before the stall is built the whole place is a building site: the stall's frame rising
 * in scaffolding and the corner beside it. Where everything stands, and the pixel scale, are the shared solver's (`place-layout.ts`,
 * given `marketFit`: the stall, the broker in front of its counter, the corner beside or under it); the ground is the shared one
 * (`placeGround`, `place-scene.ts`). Pure: the scene's size goes in, placements and boxes come out.
 */
import { lowerMeadow } from './lower-meadow';
import { marketDressing } from './market-dressing';
import { propArt } from './place-prop-art';
import { PLATE_ROW_PX } from './place-plates';
import { cornerPlacements, type Pile } from './builders-corner';
import { placeLayout, type PlaceFit } from './place-layout';
import { artSize, placeGround } from './place-scene';
import { scaffoldFor } from './scaffold';
import type { SceneGeometry } from './SceneFrame';
import { glowSprite } from './valley-places';
import type { Placement } from './valley-art';

/** The stall's art size in its own pixels (it is the `market` glow sprite). */
export const STALL_W = artSize('market').width;
export const STALL_H = artSize('market').height;

/** The broker's box (a creature, 16 by 16) from the stall's top-left: in front of the counter, a little below the art's foot. */
export const BROKER_AT = { x: 22, y: 38 };
/** The row the broker's feet stand on, from the stall's top. */
export const FRONT_FEET = BROKER_AT.y + 16;

/** What a tap on the stall opens the exchange from: the awning and the counter with the shards on it (the broker stands in front). */
export const STALL_BOX = { x: 4, y: 8, w: 38, h: 30 };
/** Where its plate hangs, in scene pixels down from the box's top: on the awning. */
export const STALL_PLATE_AT = 4;

/**
 * The Market's working area for the shared solver: the stall, the broker's seat in front of its counter (its feet `FRONT_FEET` down,
 * the plate under them) and, while a project is built (`corner`), the corner beside it or under it. The one thing this place says.
 */
export const marketFit = (corner: boolean): PlaceFit => ({
  corner,
  area: {
    left: 0,
    right: STALL_W,
    narrow: STALL_W,
    frontFeet: FRONT_FEET,
    art: { width: STALL_W, height: STALL_H },
    under: (s) => Math.ceil(PLATE_ROW_PX / s),
  },
});

/**
 * The scene: the shared ground (`placeGround`: grass and sky to every edge, the edges dressed, the trees round the stall, none on the
 * corner's side), the builders' corner (its pile of materials as `corner` says) while there is one, and the stall with the scaffolding
 * rising on it as the project fills (`steps`, V-COM-6; 0 for none). Before the Market is built (`built` false) the stall's place is the
 * art library's `market-building` (Misa's pick B: the frame with scaffolding and a half-hung awning, the same size and ground rows as
 * the stall) and no scaffolding rises over it: the prop is the site. The quiet dressing (`market-dressing.ts`: the trodden square under
 * the stall, crates, a cart, a lamp, bunting) stands round it where nothing that is tapped or named is covered.
 */
export function marketSceneDraw(steps: number, corner: Pile | null, built: boolean) {
  return (g: SceneGeometry): Placement[] => {
    const lay = placeLayout(g, marketFit(corner !== null));
    const { box } = lay;
    const dressing = marketDressing(g, lay, { target: STALL_BOX, broker: BROKER_AT });
    return [
      ...placeGround(g, lay, { trees: 'art' }),
      ...dressing.ground,
      ...lowerMeadow(g, lay, box.y + FRONT_FEET + Math.ceil(PLATE_ROW_PX / g.s)),
      ...(lay.corner === null
        ? []
        : cornerPlacements(
            lay.corner.x,
            lay.corner.y,
            corner ?? { material: 'timber', size: 's' },
          )),
      { sprite: built ? glowSprite('market') : propArt('marketBuilding'), x: box.x, y: box.y },
      ...(steps === 0 || !built
        ? []
        : [{ sprite: scaffoldFor('market', steps), x: box.x, y: box.y }]),
      ...dressing.pieces,
    ];
  };
}
