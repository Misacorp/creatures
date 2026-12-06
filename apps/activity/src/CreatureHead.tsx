import type { ComponentChildren } from 'preact';
import type { Creature, GameState } from './api';
import { shinyPalette } from './art';
import { activityBadges, loungingText, portraitAlt, type Badge } from './creature-card-view';
import type { CreatureInfo } from './creature-info';
import {
  capitalize,
  creatureName,
  elementName,
  getSpecies,
  isFestivalSpecies,
  isFirstOnServer,
  speciesName,
} from './game';
import { glyphOrUnknown } from './glyphs';
import { Sprite } from './sprites/Sprite';
import { elementIcon } from './sprites/element-icons';
import { ElementChip } from './sprites/ElementChip';
import { ArmchairIcon } from './ui/ArmchairIcon';
import { Tag } from './ui/Tag';
import { HonourRibbon, useHonour } from './valley/HonourRibbon';
import { honourName, honourTitle } from './valley/honours-view';
import { CreatureFigure } from './ui/CreatureFigure';

/** The species name as a tag, only for a creature whose name says something else (any case). */
function showsSpecies(creature: TagSubject): boolean {
  const nickname = creature.name?.trim().toLowerCase();
  return (
    nickname !== undefined &&
    nickname !== '' &&
    nickname !== speciesName(creature.species).toLowerCase()
  );
}

/** The tags `NameTags` can draw, in the order it draws them. */
export type NameTagKind =
  'rarity' | 'species' | 'element' | 'festival' | 'shiny' | 'first' | 'honour' | 'activity';

/** Every tag but the rarity (which only a popover, with no coloured name beside it, adds). */
export const DEFAULT_NAME_TAGS: readonly NameTagKind[] = [
  'species',
  'element',
  'festival',
  'shiny',
  'first',
  'honour',
  'activity',
];

/** What `NameTags` needs of a creature: the same few facts of a card's `Creature` and of a popover's `CreatureInfo`. */
export interface TagSubject {
  /** Its own creature id (has an honour to show); absent for another player's. */
  id?: string | undefined;
  species: string;
  /** The name shown: the species tag appears only when it says something else. */
  name?: string | undefined;
  shiny?: boolean | undefined;
}

/** The tag facts of a card's creature. */
export function tagSubjectOf(creature: Creature): TagSubject {
  return {
    id: creature.id,
    species: creature.species,
    name: creature.nickname ?? undefined,
    shiny: creature.shiny,
  };
}

/** What the head needs of a creature that is not yours to manage: another player's, from the raid board. */
export interface HeadCreature {
  id?: string;
  species: string;
  nickname: string | null;
  shiny: boolean;
}

/** A card's own creature (it has what the owner's tags read), not just the facts of another player's. */
const isOwned = (creature: Creature | HeadCreature): creature is Creature => 'line' in creature;

const tagSubjectOfHead = (creature: Creature | HeadCreature): TagSubject => ({
  id: creature.id,
  species: creature.species,
  name: creature.nickname ?? undefined,
  shiny: creature.shiny,
});

/** The tag facts of a `CreatureInfo` (the popover's creature). */
export function tagSubjectOfInfo(info: CreatureInfo): TagSubject {
  return {
    id: info.creatureId,
    species: info.species,
    name: info.name,
    shiny: info.shiny === true,
  };
}

/** The lounger's badge of a popover, from `CreatureInfo.loungeXp`. */
export function infoActivity(info: Pick<CreatureInfo, 'loungeXp'>): Badge[] {
  return info.loungeXp === undefined
    ? []
    : [{ text: loungingText(info.loungeXp), tone: 'lounge', entry: 'lounging', icon: 'armchair' }];
}

/**
 * The creature's tags under its name, in words, in one order on the card, the page and the creature popover:
 * the rarity (only when asked for), the species of a nickname, the element (with its icon) and role, then
 * Festival, Shiny, First on server, an honour and what it is doing now (Away, On a job, Lounging, Rested).
 * `include` picks which of them are drawn.
 *
 * How a tag explains itself is the caller's: with `open` it is a button that calls `open(entryId)` (the
 * creature popover shows the entry itself, in the same popover); with `help` it opens its glossary popover
 * (the page); with neither it is plain text (the card, whose whole face opens the page). The activity badges
 * always open their entry.
 */
export function NameTags({
  creature,
  firstOnServer,
  activity = [],
  include = DEFAULT_NAME_TAGS,
  help = false,
  open,
  class: extra = 'cc-tags',
}: {
  creature: TagSubject;
  firstOnServer: boolean;
  activity?: readonly Badge[];
  include?: readonly NameTagKind[];
  /** The page: the tags explain themselves in a glossary popover when tapped. */
  help?: boolean;
  /** Takes over `help`: how a tag explains itself, given its glossary entry id. */
  open?: ((entry: string) => void) | undefined;
  /** The row's class (`cc-tags` on a card and a page; a popover's own). */
  class?: string;
}) {
  const species = getSpecies(creature.species);
  const tags: ComponentChildren[] = [];
  const has = (kind: NameTagKind): boolean => include.includes(kind);
  // An honour the creature graduated with (phase 5 step 9b, V-TRIAL-1): a badge in the metal's name, never a stat.
  const honour = honourName(useHonour(creature.id ?? ''));
  const explain = (entry: string) =>
    open !== undefined ? { entry, onOpen: open } : help ? { entry } : {};
  if (species !== undefined && has('rarity')) {
    tags.push(
      <Tag
        key="rarity"
        kind="chip"
        class={`rarity-tag rarity-${species.rarity}`}
        {...explain('rarity')}
      >
        {capitalize(species.rarity)}
      </Tag>,
    );
  }
  if (has('species') && showsSpecies(creature)) {
    tags.push(<Tag key="species">{speciesName(creature.species)}</Tag>);
  }
  if (species !== undefined && has('element')) {
    if (open !== undefined) {
      tags.push(
        <ElementChip
          key="element"
          as="button"
          element={species.element}
          role={species.role}
          onOpen={open}
        />,
      );
    } else if (help) {
      tags.push(<ElementChip key="element" element={species.element} role={species.role} />);
    } else {
      const icon =
        elementIcon(species.element) === undefined
          ? undefined
          : { kind: 'element' as const, element: species.element };
      tags.push(
        <Tag key="element" kind="chip" tone={`t-${species.element}`} icon={icon}>
          {elementName(species.element)}
        </Tag>,
        <Tag key="role" kind="chip" tone="role-chip">
          {capitalize(species.role)}
        </Tag>,
      );
    }
  }
  if (has('festival') && isFestivalSpecies(creature.species)) {
    tags.push(
      <Tag key="festival" kind="badge" tone="festival" {...explain('festival')}>
        Festival
      </Tag>,
    );
  }
  if (has('shiny') && creature.shiny === true) {
    tags.push(
      <Tag key="shiny" kind="badge" tone="shiny" {...explain('shiny')}>
        Shiny
      </Tag>,
    );
  }
  if (has('first') && firstOnServer) {
    tags.push(
      <Tag key="first" kind="badge" tone="first" {...explain('first-on-server')}>
        First on server
      </Tag>,
    );
  }
  if (has('honour') && honour !== null) {
    tags.push(
      <Tag key="honour" kind="badge" tone="rank" label={`${honour} honour`}>
        {honour}
      </Tag>,
    );
  }
  if (has('activity')) {
    for (const badge of activity) {
      tags.push(
        <Tag
          key={badge.text}
          kind="badge"
          tone={badge.tone}
          {...(badge.entry === null ? {} : { entry: badge.entry })}
          {...(open === undefined ? {} : { onOpen: open })}
        >
          {badge.icon === 'armchair' && <ArmchairIcon />}
          {badge.text}
        </Tag>,
      );
    }
  }
  return <p class={extra}>{tags}</p>;
}

/**
 * The top of a creature, one look on the card and on its page (so a player who taps a card lands on a page
 * that starts the same way): the portrait at the top left and, beside it, the name on one line with the
 * creature's tags in words under it. The level is on the experience bar under this block, not here.
 *
 * On the card (`onOpen` given) the name is a button that opens the page, for the keyboard and screen readers;
 * an over-long name ends in "…". On the page (no `onOpen`) the name is the page's heading, plain text that may
 * wrap to two lines, and the tags explain themselves when tapped. Both name the rarity: the card in the
 * button's label, the page in a hidden word.
 */
export function CreatureHead({
  creature,
  state,
  nameId,
  onOpen,
  corner,
  nameless = false,
  scale = 4,
}: {
  /**
   * The creature. Another player's (`HeadCreature`: species, name, Shiny) has no `state`: its head has no honour, First-on-server or
   * activity tags, which are the owner's to see.
   */
  creature: Creature | HeadCreature;
  state?: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'> | undefined;
  nameId?: string;
  /** A drawer that already carries the name in its title (`valley/CreatureSummary`): the portrait and the tags only, no second name. */
  nameless?: boolean;
  /** The portrait's pixel scale; above 4 the head draws a larger portrait box (`cc-big`). */
  scale?: number;
  /** The card's: opens the page. Leave out on the page itself. */
  onOpen?: (() => void) | undefined;
  /** The card's: a small button at the end of the name's line (the armchair of `LoungeCorner`). */
  corner?: ComponentChildren;
}) {
  const species = getSpecies(creature.species);
  const shinyColours = creature.shiny ? shinyPalette(creature.species) : undefined;
  // A shiny without its own palette gets a sparkle frame instead.
  const sparkleFrame = creature.shiny && shinyColours === undefined;
  const sparkle = glyphOrUnknown('sparkle');
  // With an honour the name shows as its title: "Pip, Silver" (V-TRIAL-1); the plain name otherwise.
  const honourHeld = useHonour(creature.id ?? '');
  const owned = isOwned(creature) && state !== undefined ? creature : null;
  const name = honourTitle(creatureName(creature), honourHeld);
  const nameClass =
    species === undefined ? 'cc-name' : `cc-name rarity-name rarity-${species.rarity}`;
  return (
    <div class={`cc-head${scale > 4 ? ' cc-big' : ''}`}>
      <div class={`portrait${sparkleFrame ? ' sparkle-frame' : ''}`}>
        <CreatureFigure
          creature={creature}
          scale={scale}
          bob
          life
          alt={portraitAlt(name, creature.shiny)}
        />
        {sparkleFrame && (
          <>
            <Sprite sprite={sparkle} scale={2} class="sparkle one" />
            <Sprite sprite={sparkle} scale={2} class="sparkle two" />
          </>
        )}
        <HonourRibbon honour={honourHeld} scale={3} />
      </div>
      <div class="cc-id">
        {nameless ? null : onOpen === undefined ? (
          <h2 id={nameId} class={`${nameClass} cc-name-page`}>
            <span class="cc-name-text">{name}</span>
            {species !== undefined && <span class="visually-hidden">, {species.rarity}</span>}
          </h2>
        ) : (
          <div class="cc-name-row">
            <h3 id={nameId} class={nameClass}>
              <button
                type="button"
                class="cc-open"
                title={name}
                aria-label={`Open ${name}${species === undefined ? '' : `, ${species.rarity}`}`}
                onClick={onOpen}
              >
                {name}
              </button>
            </h3>
            {corner}
          </div>
        )}
        <NameTags
          creature={tagSubjectOfHead(creature)}
          firstOnServer={owned !== null && isFirstOnServer(owned, state?.serverFirsts ?? [])}
          activity={owned === null || state === undefined ? [] : activityBadges(owned, state)}
          help={onOpen === undefined}
        />
      </div>
    </div>
  );
}
