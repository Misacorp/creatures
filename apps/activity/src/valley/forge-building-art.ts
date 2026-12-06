/**
 * The Forge while it is being built (the art library's `valley-forge-building` set): drawn on the valley map in place of the Forge's
 * sprite while its project builds (the server's `building` state, three days), the way the Market's stall is its `market-building` prop
 * before it is built. The drawing is the hearth rising (settled 2026-12-06).
 * Pure: no clock, no randomness.
 */
import { VALLEY_FORGE_BUILDING_CONCEPTS } from '../sprites/concepts/valley-forge-building';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';

/** The art's canvas (the one `valley-levels-forge` shares) and the row its feet stand on. */
export const FORGE_BUILDING_SIZE = { width: 56, height: 60 };
export const FORGE_BUILDING_BASE = 51;

let cache: SpriteDef | undefined;

/** The Forge under construction by day. */
export function forgeBuildingSprite(): SpriteDef {
  if (cache !== undefined) return cache;
  const c = VALLEY_FORGE_BUILDING_CONCEPTS.sprites['forge-building'];
  if (c === undefined) throw new Error('valley-forge-building has no forge-building');
  const day = c.alts?.['day'];
  cache = day === undefined ? c.sprite : swapPalette(c.sprite, day);
  return cache;
}
