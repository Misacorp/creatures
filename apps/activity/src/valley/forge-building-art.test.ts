import { describe, expect, it } from 'vitest';
import {
  FORGE_BUILDING,
  FORGE_BUILDING_SIZE,
  forgeBuildingSprite,
  type ForgeBuildingLook,
} from './forge-building-art';
import { artBox, glowSprite, placePlacements, DEFAULT_LOOK } from './valley-places';

describe('the Forge under construction', () => {
  it('draws the art session’s pick, the hearth rising, unless the switch says otherwise', () => {
    expect(FORGE_BUILDING).toBe('A');
  });

  it('has the three looks at the art’s canvas, each drawn by day', () => {
    for (const look of ['A', 'B', 'C'] as ForgeBuildingLook[]) {
      const sprite = forgeBuildingSprite(look);
      expect(sprite.rows).toHaveLength(FORGE_BUILDING_SIZE.height);
      expect(sprite.rows[0]).toHaveLength(FORGE_BUILDING_SIZE.width);
    }
    expect(forgeBuildingSprite('B')).not.toBe(forgeBuildingSprite('C'));
  });

  it('stands in the Forge’s place on the map only while its project builds, on the same ground row', () => {
    const plain = placePlacements(DEFAULT_LOOK).find((p) => p.sprite === glowSprite('forge'));
    expect(plain).toBeDefined();
    const building = placePlacements({ ...DEFAULT_LOOK, forgeBuilding: true });
    expect(building.some((p) => p.sprite === glowSprite('forge'))).toBe(false);
    const art = building.find((p) => p.sprite === forgeBuildingSprite());
    expect(art).toBeDefined();
    const box = artBox('forge');
    // centred on the Forge’s sprite, and its feet (row 51) level with the sprite’s ground row (47 of 50)
    expect((art?.x ?? 0) + FORGE_BUILDING_SIZE.width / 2).toBe(box.x + box.width / 2);
    expect((art?.y ?? 0) + 51).toBe(box.y + box.height - 3 - 0);
  });
});
