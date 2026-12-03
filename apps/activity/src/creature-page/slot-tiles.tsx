import { GEAR_SLOTS } from '@creatures/game';
import type { ComponentChildren } from 'preact';
import type { Creature } from '../api';
import {
  creatureV2,
  plainText,
  savedKnack,
  talentViewOf,
  type CreatureV2,
} from '../combat-v2-view';
import { fallbackSlotOpens } from '../live-flags';
import { ItemThumb } from '../GearArt';
import type { GearSlot } from '../gear-types';
import {
  activeSetLine,
  gearName,
  itemLabel,
  rarityName,
  slotName,
  type WornItem,
} from '../gear-view';
import { usePopoverTrigger } from '../PopoverHost';
import type { TalentSlotView, TalentView } from '../talent-types';
import { GameIcon } from '../ui/GameIcon';
import { PopoverCard } from '../ui/Popover';
import { SlotTile, SlotTileRow } from '../ui/SlotTile';
import type { SlotState } from '../ui/Slot';

/** What a tile's popover says about what is in it. Plain text, rendered as text. */
interface TileNote {
  title: string;
  short?: string | undefined;
  lines?: readonly string[] | undefined;
  note?: string | undefined;
}

/**
 * One tile and what a tap does (taste CG03 B): an empty tile goes straight to its picker (`change`); a filled one opens its description in
 * the game's popover (`PopoverCard`) with a "Change" button under it when it can be changed. A tile that cannot be changed and has no popover
 * host (the workbench's bare stage) is plain content. A locked tile is never a button.
 */
function NoteTile({
  id,
  state,
  label,
  caption,
  note,
  change,
  expanded,
  opensAt,
  golden,
  children,
}: {
  /** What the popover is keyed by (one open at a time). */
  id: string;
  state: SlotState;
  label: string;
  caption: string;
  note?: TileNote | undefined;
  /** The picker this tile opens, given the tile's button (it gets the focus back). Absent: read-only. */
  change?: ((button: HTMLButtonElement) => void) | undefined;
  expanded?: boolean | undefined;
  opensAt?: number | undefined;
  golden?: boolean | undefined;
  children?: ComponentChildren;
}) {
  const { host, ref, open } = usePopoverTrigger<HTMLButtonElement>();
  const speaks = state === 'filled' && note !== undefined && host !== null;
  const acts =
    state === 'locked'
      ? false
      : state === 'empty'
        ? change !== undefined
        : speaks || change !== undefined;
  const onClick = !acts
    ? undefined
    : (): void => {
        const button = ref.current;
        if (button === null) return;
        if (state === 'filled' && note !== undefined && host !== null) {
          host.openCustom(id, button, {
            label: note.title,
            body: (
              <>
                <PopoverCard
                  title={note.title}
                  {...(note.short === undefined ? {} : { short: note.short })}
                  lines={note.lines ?? []}
                  {...(note.note === undefined ? {} : { note: note.note })}
                />
                {change !== undefined && (
                  <div class="pop-actions">
                    <button
                      type="button"
                      class="pop-action"
                      onClick={() => {
                        host.close();
                        change(button);
                      }}
                    >
                      Change
                    </button>
                  </div>
                )}
              </>
            ),
          });
          return;
        }
        change?.(button);
      };
  return (
    <SlotTile
      state={state}
      label={label}
      caption={caption}
      opensAt={opensAt}
      golden={golden ?? false}
      onClick={onClick}
      expanded={expanded === true || open}
      buttonRef={ref}
    >
      {children}
    </SlotTile>
  );
}

/** The Knack as one tile: its icon and name, or a dashed plus; a tap shows what it does. */
export function KnackTile({
  creature,
  v2,
  open,
  canPick,
  onOpen,
}: {
  creature: Creature;
  v2: CreatureV2;
  /** The Knack picker is up. */
  open: boolean;
  canPick: boolean;
  onOpen: (button: HTMLButtonElement) => void;
}) {
  const saved = savedKnack(v2);
  const change = canPick ? onOpen : undefined;
  return (
    <SlotTileRow
      label="Knack"
      tiles={[
        saved === null ? (
          <NoteTile
            id={`knack:${creature.id}`}
            state="empty"
            label={`Knack: none${canPick ? '. Choose one' : ''}`}
            caption="Knack"
            change={change}
            expanded={open}
          />
        ) : (
          <NoteTile
            id={`knack:${creature.id}`}
            state="filled"
            label={`Knack: ${saved.name}, ${plainText(saved.text)}${canPick ? '. Details' : ''}`}
            caption={saved.name}
            note={{ title: saved.name, short: plainText(saved.text) }}
            change={change}
            expanded={open}
          >
            <GameIcon icon={{ kind: 'glyph', id: 'ability' }} scale={4} />
          </NoteTile>
        ),
      ]}
    />
  );
}

/** What a worn item says in its popover: its kind and level, its lines, and (under the new rules) the lines that do nothing yet. */
function gearNote(item: WornItem): TileNote {
  return {
    title: gearName(item.baseId),
    short: `${rarityName(item.rarity)} ${slotName(item.slot).toLowerCase()}, item level ${String(item.itemLevel)}`,
    lines: item.lines ?? [],
    ...(item.effectLines !== undefined && item.effectLines.length > 0
      ? { note: `Not in the new rules yet: ${item.effectLines.join(' · ')}` }
      : {}),
  };
}

/** The three gear slots as tiles (the worn item's picture, a dashed plus, or a padlock and the level), and the set bonus line under them. */
export function GearTiles({
  creature,
  worn,
  slotOpens = fallbackSlotOpens(),
  openSlot,
  onPick,
}: {
  creature: Creature;
  worn: readonly WornItem[];
  slotOpens?: Readonly<Record<GearSlot, number>> | undefined;
  openSlot: GearSlot | null;
  /** Opens a slot's picker; absent: read-only. */
  onPick?: ((slot: GearSlot, button: HTMLButtonElement) => void) | undefined;
}) {
  const setLine = activeSetLine(worn);
  return (
    <>
      <SlotTileRow
        label="Gear"
        tiles={GEAR_SLOTS.map((slot) => {
          const name = slotName(slot);
          const item = worn.find((g) => g.slot === slot);
          const id = `gear:${creature.id}:${slot}`;
          if (item === undefined && creature.level < slotOpens[slot]) {
            return (
              <NoteTile
                key={slot}
                id={id}
                state="locked"
                label={`${name}: opens at level ${String(slotOpens[slot])}`}
                caption={name}
                opensAt={slotOpens[slot]}
              />
            );
          }
          const change =
            onPick === undefined
              ? undefined
              : (button: HTMLButtonElement): void => {
                  onPick(slot, button);
                };
          if (item === undefined) {
            return (
              <NoteTile
                key={slot}
                id={id}
                state="empty"
                label={`${name}: empty${onPick === undefined ? '' : '. Choose one'}`}
                caption={name}
                change={change}
                expanded={openSlot === slot}
              />
            );
          }
          return (
            <NoteTile
              key={slot}
              id={id}
              state="filled"
              label={`${name}: ${itemLabel(item)}${onPick === undefined ? '' : '. Details'}`}
              caption={gearName(item.baseId)}
              note={gearNote(item)}
              change={change}
              expanded={openSlot === slot}
            >
              <ItemThumb item={item} scale={3} />
            </NoteTile>
          );
        })}
      />
      {setLine !== '' && (
        <p class="cp-sets" aria-label="Set bonuses">
          {setLine}
        </p>
      )}
    </>
  );
}

/** What a talent says in its popover. */
function talentNote(talent: TalentView): TileNote {
  return {
    title: talent.name,
    short: plainText(talent.text),
    lines: talent.about === '' ? [] : [talent.about],
    ...(talent.golden ? { note: 'Golden: its effect is stronger.' } : {}),
  };
}

/** The talent slots as tiles (the signature first, always on), the same tile as gear. */
export function TalentTiles({
  creature,
  openSlot,
  onOpen,
}: {
  creature: Creature;
  openSlot: number | null;
  /** Opens the Talent Book for a slot; absent: read-only. */
  onOpen?: ((slot: number, button: HTMLButtonElement) => void) | undefined;
}) {
  const v2 = creatureV2(creature);
  const slots: readonly TalentSlotView[] =
    v2 === null
      ? creature.talents.slots
      : v2.talentsV2.slots.map((s) => ({
          ...s,
          talent: s.talent === null ? null : talentViewOf(s.talent),
        }));
  const signature = v2 === null ? creature.talents.signature : null;
  const icon = <GameIcon icon={{ kind: 'glyph', id: 'sparkle' }} scale={4} />;
  return (
    <SlotTileRow
      label="Talents"
      tiles={[
        ...(signature === null
          ? []
          : [
              <NoteTile
                key="signature"
                id={`signature:${creature.id}`}
                state="filled"
                label={`Signature talent: ${signature.name}, ${plainText(signature.text)}. What it does`}
                caption={signature.name}
                note={{
                  ...talentNote(signature),
                  note: 'Signature talent: always on. It comes with the species and never changes.',
                }}
                golden={signature.golden}
              >
                {icon}
              </NoteTile>,
            ]),
        ...slots.map((slot) => {
          const id = `talent:${creature.id}:${String(slot.slot)}`;
          if (!slot.open) {
            return (
              <NoteTile
                key={slot.slot}
                id={id}
                state="locked"
                label={`Talent slot ${String(slot.slot)}: opens at level ${String(slot.opensAt)}`}
                caption="Talent"
                opensAt={slot.opensAt}
              />
            );
          }
          const change =
            onOpen === undefined
              ? undefined
              : (button: HTMLButtonElement): void => {
                  onOpen(slot.slot, button);
                };
          return slot.talent === null ? (
            <NoteTile
              key={slot.slot}
              id={id}
              state="empty"
              label={`Talent slot ${String(slot.slot)}: empty${onOpen === undefined ? '' : '. Open the Talent Book'}`}
              caption="Talent"
              change={change}
              expanded={openSlot === slot.slot}
            />
          ) : (
            <NoteTile
              key={slot.slot}
              id={id}
              state="filled"
              label={`Talent slot ${String(slot.slot)}: ${slot.talent.name}, ${plainText(slot.talent.text)}${slot.talent.golden ? ', golden' : ''}${onOpen === undefined ? '' : '. Details'}`}
              caption={slot.talent.name}
              note={talentNote(slot.talent)}
              change={change}
              expanded={openSlot === slot.slot}
              golden={slot.talent.golden}
            >
              {icon}
            </NoteTile>
          );
        }),
      ]}
    />
  );
}
