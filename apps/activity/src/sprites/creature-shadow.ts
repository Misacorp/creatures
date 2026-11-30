/**
 * The ground shadow under a creature (`ui/CreatureFigure`'s `shadow`). Three sizes, picked by the creature
 * sprite's width. PLACEHOLDER: ellipses drawn in code until the art set `valley-shared-marks` lands its
 * `shadow-s` (12x3), `shadow-m` (16x4) and `shadow-l` (24x5); then replace the three entries of `SHADOWS`
 * with the art by those names. Nothing else changes.
 */
import { spriteSize, type SpriteDef } from './sprite-data';

export type ShadowName = 'shadow-s' | 'shadow-m' | 'shadow-l';

const INK = '#1c1a2c';

/** A filled ellipse `width` x `height`, every row centred (row widths stay even so they centre on an even sprite). */
function ellipse(width: number, height: number): SpriteDef {
  const rows: string[] = [];
  for (let r = 0; r < height; r++) {
    const y = (r + 0.5 - height / 2) / (height / 2);
    let w = Math.round((width * Math.sqrt(1 - y * y)) / 2) * 2;
    w = Math.max(2, Math.min(width, w));
    const pad = (width - w) / 2;
    rows.push('.'.repeat(pad) + 'k'.repeat(w) + '.'.repeat(pad));
  }
  return { rows, palette: { k: INK } };
}

export const SHADOWS: Readonly<Record<ShadowName, SpriteDef>> = {
  'shadow-s': ellipse(12, 3),
  'shadow-m': ellipse(16, 4),
  'shadow-l': ellipse(24, 5),
};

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
  const sprite = SHADOWS[name];
  return { name, sprite, left: Math.floor((spriteWidth - spriteSize(sprite).width) / 2) };
}
