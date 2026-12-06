import { shinyPalette } from '../art';
import { cssVars } from '../css-vars';
import { Sprite } from '../sprites/Sprite';
import type { LifeState } from '../sprites/life-clock';
import { shadowFor } from '../sprites/creature-shadow';
import { creatureSpriteOrFallback } from '../sprites/creature-sprites';
import { spriteSize, type SpriteDef } from '../sprites/sprite-data';
import { HonourRibbon } from '../valley/HonourRibbon';
import { wornSprite, type WornPiece } from '../worn-gear';

/** What the figure needs of a creature: its species, and (all optional) its id, Shiny and worn gear. */
export interface FigureCreature {
  id?: string;
  species: string;
  shiny?: boolean | undefined;
  gear?: readonly WornPiece[] | undefined;
}

/**
 * The sprite and Shiny colours of a creature: the one rule every picture of a creature follows. `palette` replaces the colours (a scene's
 * light pass, the House's twilight, tints the creature); absent, the creature's own (Shiny, or none).
 */
export function figureLook(
  creature: FigureCreature,
  palette?: Readonly<Record<string, string>>,
  tint?: PaletteTint,
): {
  sprite: SpriteDef;
  palette: Readonly<Record<string, string>> | undefined;
} {
  const sprite =
    wornSprite(creature.species, creature.gear ?? []) ?? creatureSpriteOrFallback(creature.species);
  const own = palette ?? (creature.shiny === true ? shinyPalette(creature.species) : undefined);
  // Without a tint the palette is exactly what it always was (the same object, or none).
  if (tint === undefined) return { sprite, palette: own };
  return { sprite, palette: tint({ ...sprite.palette, ...own }) };
}

/**
 * A transform of a figure's colours (a room's tint, a dusk pass). It gets every colour the figure would draw with (the sprite's own,
 * with `palette` or the Shiny colours laid over them) and returns the colours to draw instead; keys it leaves out stay as they are.
 */
export type PaletteTint = (
  colours: Readonly<Record<string, string>>,
) => Readonly<Record<string, string>>;

/**
 * The one picture of a creature: its sprite with the gear it wears, its Shiny colours, and optionally a ground
 * shadow, an idle bob, a blink (and twinkle when Shiny) and the honour ribbon. Use it wherever a creature is drawn,
 * never `Sprite` with `creatureSpriteOrFallback` by hand (UX audit U05). Props say what to show, never where it sits.
 *
 * - `scale`: pixel scale (default 4).
 * - `life`: `true` blinks with the creature's id as the seed; a string is the seed (a species id, say).
 * - `hold`: shows one frame of the life and runs no timer (`{ blink: true }`: eyes shut, a sleeper). Needs `life`.
 * - `shadow`: an ellipse one row below the feet, centred under the bottom row; it adds no size to the box.
 * - `honour`: 1 to 3 draws the ribbon at the sprite's lower right (`valley/HonourRibbon`).
 * - `alt`: words for screen readers; without it the picture is decoration (the name sits beside it).
 * - `palette`: colours that replace the creature's own, Shiny included (a scene's light pass tints creatures; build it from the sprite's
 *   colours). Absent: today's look.
 * - `tint`: a function that transforms the colours the figure would draw with (a room's tint): it gets them all and returns the result.
 *   Applied after `palette` and Shiny; absent: today's look, byte for byte.
 * - `class`: put on the sprite itself.
 * With neither `shadow` nor `honour` the figure is the bare sprite canvas; with one it sits in a `.creature-figure` box.
 */
export function CreatureFigure({
  creature,
  scale = 4,
  bob = false,
  life = false,
  hold,
  shadow = false,
  honour = 0,
  palette: override,
  tint,
  alt,
  class: extra,
}: {
  creature: FigureCreature;
  scale?: number;
  bob?: boolean;
  life?: boolean | string;
  hold?: Partial<LifeState> | undefined;
  shadow?: boolean;
  honour?: number;
  palette?: Readonly<Record<string, string>> | undefined;
  tint?: PaletteTint | undefined;
  alt?: string | undefined;
  class?: string;
}) {
  const { sprite, palette } = figureLook(creature, override, tint);
  const seed = typeof life === 'string' ? life : (creature.id ?? creature.species);
  const picture = (
    <Sprite
      sprite={sprite}
      scale={scale}
      bob={bob}
      {...(life === false ? {} : { life: { seed, shiny: creature.shiny === true } })}
      {...(hold === undefined ? {} : { hold })}
      {...(alt === undefined ? {} : { alt })}
      {...(extra === undefined ? {} : { class: extra })}
      {...(palette === undefined ? {} : { palette })}
    />
  );
  if (!shadow && honour <= 0) return picture;
  const factor = Math.max(1, Math.floor(scale));
  const under = shadow ? shadowFor(spriteSize(sprite).width) : null;
  return (
    <span class="creature-figure">
      {under !== null && (
        <span
          class="creature-shadow"
          data-shadow={under.name}
          aria-hidden="true"
          ref={cssVars({ '--shadow-left': `${String(under.left * factor)}px` })}
        >
          <Sprite sprite={under.sprite} scale={factor} />
        </span>
      )}
      {picture}
      {honour > 0 && <HonourRibbon honour={honour} scale={Math.max(1, factor - 1)} />}
    </span>
  );
}
