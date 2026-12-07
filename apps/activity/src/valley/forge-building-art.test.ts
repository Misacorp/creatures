import { describe, expect, it } from 'vitest';
import { FORGE_BUILDING_SIZE, forgeBuildingSprite } from './forge-building-art';
import { artBox, glowSprite, placePlacements, DEFAULT_LOOK } from './valley-places';

describe('the Forge under construction', () => {
  it('has the art’s canvas, drawn by day', () => {
    const sprite = forgeBuildingSprite();
    expect(sprite.rows).toHaveLength(FORGE_BUILDING_SIZE.height);
    expect(sprite.rows[0]).toHaveLength(FORGE_BUILDING_SIZE.width);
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
