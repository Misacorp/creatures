import { creatureSpriteOrFallback } from '../sprites/creature-sprites';
import { ElementChip } from '../sprites/ElementChip';
import { Sprite } from '../sprites/Sprite';
import { getSpecies } from '../game';
import { GearList } from '../GearList';
import type { WornItem } from '../gear-view';
import { TalentChip } from '../TalentChip';
import type { TalentView } from '../talent-types';
import { Nameplate } from '../ui/Nameplate';
import { KnackSlotRow } from './KnackPicker';

/**
 * Another player's creature, read-only: what a teammate's creature on the raid board shows (the board sends the parts of it, not a whole
 * `Creature`, so this takes them as plain data). The head (the portrait, the name and level, the element and role), a line saying whose
 * it is and where, its Knack in the configurator's Knack slot (a box with no tap), its talents with their text and the gear it wears in
 * the gear list. It has no edit control at all: nothing here is a button, so a screen puts its own action (Ask to swap) in the footer.
 * The pieces are the configurator's own (`KnackSlotRow`, `GearList`, `TalentChip`), so the two look the same.
 */
export function ForeignCreature({
  species,
  name,
  level,
  line,
  knack,
  talents,
  gear,
}: {
  /** The species id (the portrait and the element and role come from it). */
  species: string;
  /** What to call it (its nickname, else its species name). Plain text. */
  name: string;
  level: number;
  /** One quiet line under the head: whose it is and where it stands ("Mira · Seat 2"). */
  line?: string | undefined;
  /** Its saved Knack (the board sends the name only); null or absent: no Knack slot is drawn. */
  knack?: { name: string; text?: string | undefined } | null | undefined;
  /** Its slotted talents, as chips with their text. */
  talents: readonly TalentView[];
  /** What it wears (`WornItem`s); only what is worn is listed. */
  gear: readonly WornItem[];
}) {
  const info = getSpecies(species);
  return (
    <div class="fc-stack">
      <div class="fc-head">
        <Sprite sprite={creatureSpriteOrFallback(species)} scale={4} />
        <div class="fc-head-text">
          <Nameplate level={level} levelPrefix="Lv">
            {name}
          </Nameplate>
          {info !== undefined && <ElementChip element={info.element} role={info.role} />}
        </div>
      </div>
      {line !== undefined && <p class="muted small">{line}</p>}
      {knack != null && <KnackSlotRow saved={knack} />}
      {talents.length > 0 && (
        <ul class="fc-talents" aria-label="Talents">
          {talents.map((t) => (
            <li key={t.id ?? t.name}>
              <TalentChip talent={t} />
            </li>
          ))}
        </ul>
      )}
      {gear.length > 0 && <GearList level={level} worn={gear} emptySlots={false} />}
    </div>
  );
}
