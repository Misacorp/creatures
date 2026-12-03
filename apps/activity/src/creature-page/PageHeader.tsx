import type { Creature, GameState } from '../api';
import type { GearState } from '../gear-types';
import { xpWords } from '../creature-card-view';
import { CreatureHead } from '../CreatureHead';
import { experienceLabel } from '../CreatureProgress';
import { XpTrack } from '../ui/XpTrack';
import { TrialPips } from '../valley/TrialPips';
import { CreatureHero } from './CreatureHero';
import { skillRows } from './skill-rows';

/** The head's bars, each on or off: the level and experience, the explorer rank, the Crafting level. */
export interface HeaderParts {
  experience?: boolean;
  explorer?: boolean;
  crafting?: boolean;
}

/** The card's experience row (the level tag and the bar): the page's head and every drawer that sums a creature up draw it the same way. */
export function ExperienceRow({ creature }: { creature: Creature }) {
  return (
    <XpTrack
      level={creature.level}
      value={creature.exp}
      max={creature.expNeeded ?? 1}
      top={creature.expNeeded === null}
      label={experienceLabel(creature)}
      text={xpWords(creature)}
      levelEntry="level"
    />
  );
}

/**
 * The creature page's head: the card's own top (`CreatureHead`: the portrait at the top left, the name, the
 * tags in words under it, in the card's order) and then the card's experience row (`XpTrack`: the level tag
 * at the left, the bar with its numbers inside), so a player who taps a card lands on a page that starts the
 * same way. The page differs only where it must: the name is the page's heading (it may wrap to two lines;
 * a hidden word says the rarity aloud), the tags open their glossary entries, and the level tag opens the
 * level's explanation (no "?" drawn). There is no "Next: ..." line. Under the experience row sit the
 * Explorer rank and Crafting level bars (`skillRows`), so a player can tell who to send exploring and who to
 * put in the Workshop; `skills` is the gear view's (Crafting waits until it has loaded).
 */
export function PageHeader({
  creature,
  state,
  nameId,
  skills,
  parts,
  hero = false,
}: {
  creature: Creature;
  state: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  nameId: string;
  skills?: GearState['skills'] | undefined;
  /** Which bars to draw (the configurator asks for the ones its task needs); absent: all of them, as the page does. */
  parts?: HeaderParts | undefined;
  /** Layout B: the creature's big picture and its name once, instead of the card's small head. */
  hero?: boolean;
}) {
  const shows = (part: keyof HeaderParts): boolean => parts === undefined || parts[part] === true;
  return (
    <div class="cp-head">
      {hero ? (
        <CreatureHero creature={creature} state={state} nameId={nameId} />
      ) : (
        <CreatureHead creature={creature} state={state} nameId={nameId} />
      )}
      {shows('experience') && <ExperienceRow creature={creature} />}
      {shows('experience') && <TrialPips creature={creature} />}
      {skillRows(creature, skills)
        .filter((row) => shows(row.kind))
        .map((row) => (
          <XpTrack
            key={row.kind}
            kind={row.kind}
            unit={row.unit}
            level={row.level}
            value={row.value}
            max={row.max}
            top={row.top}
            label={row.label}
            text={row.text}
            levelEntry={row.entry}
          />
        ))}
    </div>
  );
}
