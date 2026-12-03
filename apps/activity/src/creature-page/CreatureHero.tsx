import type { Creature, GameState } from '../api';
import { activityBadges, portraitAlt } from '../creature-card-view';
import { DEFAULT_NAME_TAGS, NameTags, tagSubjectOf, type NameTagKind } from '../CreatureHead';
import { cssVars } from '../css-vars';
import { creatureName, getSpecies, isFirstOnServer } from '../game';
import { spriteSize } from '../sprites/sprite-data';
import { CreatureFigure, figureLook } from '../ui/CreatureFigure';
import { useHonour } from '../valley/HonourRibbon';
import { honourTitle } from '../valley/honours-view';

/** The most CSS pixels the larger side of the picture takes, so the biggest creature still fits a 360 px phone with air around it. */
const HERO_BOX = 160;
const HERO_MIN = 4;
const HERO_MAX = 10;

/**
 * The pixel scale of the page's big picture (layout B): a whole number, as large as keeps the sprite's longer side within `HERO_BOX`
 * (never below `HERO_MIN`, so a big creature is still bigger than the old 48 px thumbnail, nor above `HERO_MAX`).
 */
export function heroScale(size: { width: number; height: number }): number {
  const longest = Math.max(size.width, size.height, 1);
  return Math.max(HERO_MIN, Math.min(HERO_MAX, Math.floor(HERO_BOX / longest)));
}

/** Every tag but the species: the name is said once (the species is in About). */
const HERO_TAGS: readonly NameTagKind[] = DEFAULT_NAME_TAGS.filter((kind) => kind !== 'species');

/**
 * The top of the creature page in layout B: the creature itself, large, on its ground shadow with the gear it wears and its Shiny colours
 * (`CreatureFigure`), then its name once (the page's heading, in its rarity colour) and its tags in words. Nothing is beside the picture.
 */
export function CreatureHero({
  creature,
  state,
  nameId,
}: {
  creature: Creature;
  state: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  nameId: string;
}) {
  const species = getSpecies(creature.species);
  const honour = useHonour(creature.id);
  const name = honourTitle(creatureName(creature), honour);
  const scale = heroScale(spriteSize(figureLook(creature).sprite));
  return (
    <div class="cp-hero">
      <div class="cp-figure" ref={cssVars({ '--hero-scale': scale })}>
        <CreatureFigure
          creature={creature}
          scale={scale}
          bob
          life
          shadow
          honour={honour}
          alt={portraitAlt(name, creature.shiny)}
        />
      </div>
      <h2
        id={nameId}
        class={`cc-name cc-name-page cp-hero-name${species === undefined ? '' : ` rarity-name rarity-${species.rarity}`}`}
      >
        <span class="cc-name-text">{name}</span>
        {species !== undefined && <span class="visually-hidden">, {species.rarity}</span>}
      </h2>
      <NameTags
        creature={tagSubjectOf(creature)}
        firstOnServer={isFirstOnServer(creature, state.serverFirsts)}
        activity={activityBadges(creature, state)}
        include={HERO_TAGS}
        help
        class="cc-tags cp-hero-tags"
      />
    </div>
  );
}
