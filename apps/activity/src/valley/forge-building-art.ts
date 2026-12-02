/**
 * The Forge while it is being built (the art library's `valley-forge-building` set): drawn on the valley map in place of the Forge's
 * sprite while its project builds (the server's `building` state, three days), the way the Market's stall is its `market-building` prop
 * before it is built. Three drawings: `A` the hearth rising (the art session's pick), `B` the finished level 1 forge with a scaffolded
 * new wing, `C` the frame wrapped in canvas. One constant, `FORGE_BUILDING`, says which is drawn, for Misa to pick from pictures.
 * Pure: no clock, no randomness.
 */
import { VALLEY_FORGE_BUILDING_CONCEPTS } from '../sprites/concepts/valley-forge-building';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';

export type ForgeBuildingLook = 'A' | 'B' | 'C';
export const FORGE_BUILDING: ForgeBuildingLook = 'A';

/** The art's canvas (the one `valley-levels-forge` shares) and the row its feet stand on. */
export const FORGE_BUILDING_SIZE = { width: 56, height: 60 };
export const FORGE_BUILDING_BASE = 51;

const cache = new Map<ForgeBuildingLook, SpriteDef>();

/** The Forge under construction by day (`look`, the constant's drawing by default); the variants carry their own day versions. */
export function forgeBuildingSprite(look: ForgeBuildingLook = FORGE_BUILDING): SpriteDef {
  const hit = cache.get(look);
  if (hit !== undefined) return hit;
  const c = VALLEY_FORGE_BUILDING_CONCEPTS.sprites['forge-building'];
  if (c === undefined) throw new Error('valley-forge-building has no forge-building');
  const day = c.alts?.['day'];
  const variants = c.variants ?? {};
  const pick =
    look === 'A'
      ? day === undefined
        ? c.sprite
        : swapPalette(c.sprite, day)
      : variants[look === 'B' ? 'B-new-wing-day' : 'C-wrapped-day'];
  if (pick === undefined) throw new Error(`the Forge under construction has no look ${look}`);
  cache.set(look, pick);
  return pick;
}
