import { GEAR_SLOTS } from '@creatures/game';
import type { Creature } from './api';
import { lockedText, talentKit } from './creature-card-view';
import type { GearSlot } from './gear-types';
import { itemLabel, slotName } from './gear-view';
import { ItemThumb } from './GearArt';

/**
 * What a creature wears and knows, in one compact strip: the three gear slots as tiles (the item's picture, a dashed plus for an empty slot,
 * "Lv 13" for one not open yet) and the talents as chips, all across the full width. The Creatures card draws it. It only says what was tapped; the owner decides
 * what a tap does (the card opens its page on that part).
 */
export function CreatureLoadout({
  creature,
  slotOpens,
  onGear,
  onTalents,
}: {
  creature: Creature;
  /** The level each gear slot opens at. */
  slotOpens: Readonly<Record<GearSlot, number>>;
  onGear: (slot: GearSlot, button: HTMLButtonElement) => void;
  onTalents: () => void;
}) {
  const kit = talentKit(creature);
  return (
    <div class="cc-kit">
      <ul class="cc-gear" aria-label="Gear">
        {GEAR_SLOTS.map((slot) => {
          const worn = creature.gear.find((g) => g.slot === slot);
          const locked = creature.level < slotOpens[slot];
          const label = locked
            ? `${slotName(slot)}: opens at level ${String(slotOpens[slot])}`
            : worn === undefined
              ? `${slotName(slot)}: empty`
              : `${slotName(slot)}: ${itemLabel(worn)}`;
          return (
            <li key={slot}>
              <button
                type="button"
                class={locked ? 'cc-slot locked' : 'cc-slot'}
                disabled={locked}
                aria-label={label}
                title={worn === undefined ? undefined : itemLabel(worn)}
                onClick={(event) => {
                  onGear(slot, event.currentTarget);
                }}
              >
                {worn !== undefined ? (
                  <ItemThumb item={worn} scale={3} />
                ) : (
                  <span class="cc-slot-empty pix" aria-hidden="true">
                    {locked ? `Lv ${String(slotOpens[slot])}` : '+'}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" class="cc-talents" aria-label={kit.label} onClick={onTalents}>
        {kit.chips.map((chip) => (
          <span
            key={chip.key}
            class={`cc-chip${chip.golden ? ' golden' : ''}${chip.kind === 'empty' ? ' empty' : ''}`}
            aria-hidden="true"
          >
            <span class={chip.golden ? 'pix gold-shimmer' : 'pix'}>{chip.name}</span>
          </span>
        ))}
        {kit.locked.length > 0 && (
          <span class="cc-chip locked-slots pix" aria-hidden="true">
            {lockedText(kit.locked)}
          </span>
        )}
      </button>
    </div>
  );
}
