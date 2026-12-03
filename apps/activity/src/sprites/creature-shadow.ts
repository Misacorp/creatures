/**
 * The ground shadow under a creature (`ui/CreatureFigure`'s `shadow`). Three sizes, picked by the creature sprite's width: the art set
 * `valley-shared-marks`' `shadow-s` (12x3), `shadow-m` (16x4) and `shadow-l` (24x5), drawn by day (`shared-marks.ts`). Centred under the
 * sprite's bottom row; the figure puts the shadow's top row on the row under the feet.
 */
import { spriteSize, type SpriteDef } from './sprite-data';
import { sharedMark } from './shared-marks';

export type ShadowName = 'shadow-s' | 'shadow-m' | 'shadow-l';

/** The art of each shadow by name. */
export function shadowArt(name: ShadowName): SpriteDef {
  return sharedMark(name);
}

/** The shadow for a creature sprite this many pixels wide: small up to 12, medium up to 18, large above. */
export function shadowNameFor(spriteWidth: number): ShadowName {
  if (spriteWidth <= 12) return 'shadow-s';
  if (spriteWidth <= 18) return 'shadow-m';
  return 'shadow-l';
}

/** The shadow under a sprite: its name, its art, and its left offset in sprite pixels (centred under the bottom row). */
export function shadowFor(spriteWidth: number): {
  name: ShadowName;
  sprite: SpriteDef;
  left: number;
} {
  const name = shadowNameFor(spriteWidth);
  const sprite = shadowArt(name);
  return { name, sprite, left: Math.floor((spriteWidth - spriteSize(sprite).width) / 2) };
}
