import { describe, expect, it } from 'vitest';
import { CORNER } from './builders-corner';
import { placeLayout, type PlaceFit } from './place-layout';
import { artSize, edgeDressing, groundBlocks, groundTrees, placeGround } from './place-scene';
import { sceneGeometry } from './SceneFrame';

const art = artSize('market');
const fit = (corner: boolean): PlaceFit => ({
  corner,
  area: { left: 0, right: art.width, narrow: art.width, frontFeet: 54, under: () => 6, art },
});

describe('placeGround', () => {
  const g = sceneGeometry(1100, 800, 4);

  it('is grass, sky, the edge dressing and the trees, back to front', () => {
    const lay = placeLayout(g, fit(true));
    const ground = placeGround(g, lay, { trees: 'art' });
    const dressing = edgeDressing(g, lay.box, lay.extent);
    const trees = groundTrees(lay, 'art');
    expect(dressing.length).toBeGreaterThan(0);
    expect(ground.slice(-(dressing.length + trees.length))).toEqual([...dressing, ...trees]);
    expect(ground.length).toBeGreaterThan(dressing.length + trees.length);
  });

  it('leaves the trees off the builders’ corner’s side while it stands beside the art, for either kind of trees', () => {
    const lay = placeLayout(g, fit(true));
    expect(lay.mode).toBe('beside');
    for (const kind of ['art', 'ring'] as const) {
      const trees = groundTrees(lay, kind);
      expect(trees.length).toBeGreaterThan(0);
      for (const t of trees) expect(t.x).toBeLessThan(lay.box.x + lay.box.width);
    }
    // With no corner, or under the art on a phone, the trees stand all round it.
    const all = groundTrees({ ...lay, mode: 'none' }, 'art');
    expect(all).toHaveLength(6);
    expect(all.length).toBeGreaterThan(groundTrees(lay, 'art').length);
    const below = placeLayout(sceneGeometry(390, 844, 3), fit(true));
    expect(below.mode).toBe('below');
    expect(groundTrees(below, 'art')).toHaveLength(6);
  });

  it('ring trees stand just outside the working area’s ring', () => {
    const lay = placeLayout(g, fit(false));
    const trees = groundTrees(lay, 'ring');
    expect(trees).toHaveLength(6);
    expect(Math.min(...trees.map((t) => t.x))).toBeLessThan(lay.ring.left);
  });
});

describe('groundBlocks', () => {
  it('blocks every dressing piece and tree drawn, the corner and the place’s own solids', () => {
    const g = sceneGeometry(1100, 800, 4);
    const lay = placeLayout(g, fit(true));
    const solid = { x: 1, y: 2, width: 3, height: 4 };
    const blocks = groundBlocks(g, lay, { trees: 'art', solids: [solid] });
    const n = groundTrees(lay, 'art').length + edgeDressing(g, lay.box, lay.extent).length;
    expect(blocks).toHaveLength(n + 2);
    expect(blocks).toContainEqual(solid);
    expect(blocks).toContainEqual({
      x: lay.corner?.x,
      y: lay.corner?.y,
      width: CORNER.w,
      height: CORNER.h,
    });
  });
});
