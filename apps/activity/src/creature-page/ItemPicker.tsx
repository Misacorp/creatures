import { useEffect, useRef, useState } from 'preact/hooks';
import type { Creature } from '../api';
import { creatureName } from '../game';
import type { GearItem, GearSlot } from '../gear-types';
import { gearName, itemLabel, setPiecesWith, slotName } from '../gear-view';
import { ItemCard } from '../ItemCard';
import { ItemTile } from '../ItemTile';
import { BAG_COLUMNS } from '../InventoryGrid';
import { cssVars } from '../css-vars';
import { FlipArea } from '../ui/Flipper';
import { flipOver } from '../ui/flip-logic';
import { Switch } from '../ui/Switch';
import { CARD_IN_PLACE, ItemStep, StepBody, StepHold } from '../valley/PanelStep';
import { diffItems } from './compare-diff';
import { loadCompareOn, saveCompareOn } from './compare-pref';
import { SHEET_FRAME, type PickerSlot } from './picker-frame';
import { compactReason, pickerChoices } from './picker-view';

/** The grid's tiles per row: the bag's number (`BAG_COLUMNS`), so a narrow drawer and a sheet show the same grid. */
const columns = cssVars({ '--cols': BAG_COLUMNS });

/** What the picker's content takes: the creature, the bag and what to do with an item. Nothing about where it is drawn. */
export interface ItemPickerContentProps {
  /** Back from the grid (and what happens once an item is worn): the step's Back, or the sheet's close. */
  onClose: () => void;
  slot: GearSlot;
  creature: Creature;
  /** The other creatures (the picker says who wears an item that would move). */
  creatures: readonly Creature[];
  /** The bag: every item the server lists (all slots; the picker shows this slot's). Null while it loads. */
  items: readonly GearItem[] | null;
  busy?: boolean;
  /** Wear this item (an item another creature wears moves over). */
  onEquip: (item: GearItem) => void;
  /** Take the worn item off. */
  onTakeOff: (item: GearItem) => void;
  /** The grid step draws its own Back head (a step of a drawer does; a sheet has its heading and X instead). */
  backHead?: boolean;
  /** The item the picker starts on (the workbench shows a swap); none, when absent. */
  initialPicked?: string;
  /** The compare switch's starting state (the workbench shows it off); the viewer's stored setting, else on, when absent. */
  initialCompare?: boolean;
}

export interface ItemPickerProps extends Omit<ItemPickerContentProps, 'backHead'> {
  open: boolean;
  returnFocusTo?: HTMLElement | null;
}

/**
 * One entry of the grid: an item, whether the creature wears it, who else does (their name and species) and
 * the game's reason it cannot be worn here. An item another creature wears is taken: greyed out in the grid,
 * and moved only by its own button ("Take from Pebble"), never by a plain Equip.
 */
interface Cell {
  item: GearItem;
  worn: boolean;
  wornBy: string | null;
  wornBySpecies: string | null;
  blocked: string | null;
}

/** Greyed out in the grid: it cannot be worn, or another creature wears it. */
function dimmed(cell: Cell): boolean {
  return cell.blocked !== null || cell.wornBy !== null;
}

/**
 * What can be done with the selected item, in the item step's pinned footer: the Compare switch at the left and, at the right, Equip,
 * Take off, "Take from Pebble" or the reason it cannot be worn.
 */
function PickActions({
  cell,
  compareOn,
  onCompareChange,
  busy,
  onEquip,
  onTakeOff,
}: {
  cell: Cell;
  compareOn: boolean;
  onCompareChange: (on: boolean) => void;
  busy: boolean;
  onEquip: (item: GearItem) => void;
  onTakeOff: (item: GearItem) => void;
}) {
  const { item, worn, wornBy, blocked } = cell;
  // Nothing to compare when the item is the worn one: no switch then. An empty slot compares against nothing
  // (every stat a gain, every line new), so the switch keeps its place beside Equip.
  const comparable = !worn;
  return (
    <div class="ip-actions">
      {comparable && <Switch on={compareOn} onChange={onCompareChange} label="Compare" />}
      {worn ? (
        <button
          type="button"
          class="ip-act"
          disabled={busy}
          onClick={() => {
            onTakeOff(item);
          }}
        >
          Take off
        </button>
      ) : blocked !== null ? (
        <span class="ip-reason">{blocked}</span>
      ) : wornBy !== null ? (
        // Not the gold Equip: the words say whose item it is, so moving it is never a surprise.
        <button
          type="button"
          class="ip-act"
          disabled={busy}
          onClick={() => {
            onEquip(item);
          }}
        >
          Take from {wornBy}
        </button>
      ) : (
        <button
          type="button"
          class="ip-act primary"
          disabled={busy}
          onClick={() => {
            onEquip(item);
          }}
        >
          Equip
        </button>
      )}
    </div>
  );
}

/**
 * The item picker's content: an icon grid (the worn item first, then the bag's wearable items, then the ones this creature cannot wear,
 * each with its short reason under it; the worn one carries the tile's "Worn" flag) and, once an item is tapped, that item as the one
 * item card (`ItemStep`, the arrows flip through the grid's items) with Equip, Take off and Compare pinned under it. The item is a
 * step of the grid with its own Back. While the gear view loads it says "Loading...". The server decides what is accepted; the
 * callbacks only ask. Whoever places it frames it (`picker-frame`): a page in a sheet, a canvas drawer as a step.
 */
export function ItemPickerContent({
  onClose,
  slot,
  creature,
  creatures,
  items,
  busy = false,
  onEquip,
  onTakeOff,
  backHead = true,
  initialPicked,
  initialCompare,
}: ItemPickerContentProps) {
  // The switch is remembered per viewer; it is read when the picker opens and written when it is flipped.
  const [compareOn, setCompareOn] = useState<boolean>(() => initialCompare ?? loadCompareOn());
  const choices = items === null ? [] : pickerChoices(items, creature, creatures, slot);
  const wornId = creature.gear.find((g) => g.slot === slot)?.id;
  const worn = items?.find((i) => i.id === wornId);
  const cells: Cell[] = [
    ...(worn === undefined
      ? []
      : [{ item: worn, worn: true, wornBy: null, wornBySpecies: null, blocked: null }]),
    ...choices.map((choice) => ({
      item: choice.item,
      worn: false,
      wornBy: choice.wornBy,
      wornBySpecies: choice.wornBySpecies,
      blocked: compactReason(choice.item, creature),
    })),
  ];
  const [picked, setPicked] = useState<string | null>(initialPicked ?? null);
  // It opens on the grid (it has the whole drawer) until an item is tapped; Back from the card returns to it with the item marked.
  // (The workbench starts on an item with `initialPicked`.)
  const [cardOpen, setCardOpen] = useState(initialPicked !== undefined);
  const shown = cells.find((c) => c.item.id === picked);
  const selected = cardOpen ? shown : undefined;
  // The card closed: the focus goes to the item that stays marked in the grid.
  const grid = useRef<HTMLUListElement>(null);
  const wasOpen = useRef(cardOpen);
  useEffect(() => {
    if (wasOpen.current && !cardOpen)
      grid.current?.querySelector<HTMLElement>('.selected')?.focus();
    wasOpen.current = cardOpen;
  }, [cardOpen]);

  const at = selected === undefined ? -1 : cells.indexOf(selected);
  const flip = flipOver({
    list: cells,
    at,
    noun: 'item',
    nameOf: (cell) => gearName(cell.item.baseId),
    pick: (cell) => {
      setPicked(cell.item.id);
    },
  });
  const comparing = selected !== undefined && !selected.worn && compareOn;

  return (
    <StepHold
      list={
        <StepBody
          title={slotName(slot)}
          backLabel={`to ${creatureName(creature)}`}
          onBack={onClose}
          showHeader={backHead}
          focusBack={backHead}
        >
          {items === null ? (
            <p class="muted ip-none">Loading...</p>
          ) : cells.length === 0 ? (
            <p class="muted ip-none">No {slotName(slot).toLowerCase()}s.</p>
          ) : (
            <>
              {choices.length > 0 && (
                <p class="muted small">{`${String(choices.length)} in the bag`}</p>
              )}
              <ul
                ref={(el) => {
                  grid.current = el;
                  columns(el);
                }}
                class="item-grid item-grid-cols"
                aria-label={`${slotName(slot)}s`}
              >
                {cells.map((cell) => (
                  <ItemTile
                    key={cell.item.id}
                    item={cell.item}
                    label={`${itemLabel(cell.item)}${cell.worn ? ', worn now' : ''}${cell.wornBy === null ? '' : `, worn by ${cell.wornBy}`}${cell.blocked === null ? '' : `. ${cell.blocked}`}`}
                    selected={cell.item.id === shown?.item.id}
                    pressed={cell.item.id === selected?.item.id}
                    blocked={dimmed(cell)}
                    flag={cell.worn ? 'Worn' : null}
                    wearer={cell.wornBySpecies}
                    onSelect={() => {
                      setPicked(cell.item.id);
                      setCardOpen(true);
                    }}
                  />
                ))}
              </ul>
            </>
          )}
        </StepBody>
      }
      step={
        selected === undefined ? null : (
          <ItemStep
            key={selected.item.id}
            title={gearName(selected.item.baseId)}
            backLabel={`to the ${slotName(slot).toLowerCase()}s`}
            flip={flip}
            onBack={() => {
              setCardOpen(false);
            }}
            {...CARD_IN_PLACE}
            footer={
              <PickActions
                cell={selected}
                compareOn={compareOn}
                onCompareChange={(on) => {
                  setCompareOn(on);
                  saveCompareOn(on);
                }}
                busy={busy}
                onEquip={onEquip}
                onTakeOff={onTakeOff}
              />
            }
          >
            <FlipArea flip={flip}>
              <div class="pix-panel">
                <ItemCard
                  item={selected.item}
                  plainRarity
                  spriteScale={4}
                  wornInSet={setPiecesWith(selected.item, creature.gear)}
                  {...(comparing ? { diff: diffItems(selected.item, worn ?? null) } : {})}
                />
              </div>
            </FlipArea>
          </ItemStep>
        )
      }
    />
  );
}

/** The item picker as a `PickerSlot`, for a frame to place (a sheet over a page, or a step of a canvas drawer). */
export function itemPickerSlot({
  returnFocusTo,
  ...props
}: Omit<ItemPickerProps, 'open'>): PickerSlot {
  return {
    title: slotName(props.slot),
    sheetClass: 'picker-drawer',
    onClose: props.onClose,
    returnFocusTo,
    content: (backHead) => <ItemPickerContent {...props} backHead={backHead} />,
  };
}

/** The item picker as a bottom sheet (a page's frame, `SHEET_FRAME`). */
export function ItemPickerDrawer({ open, ...props }: ItemPickerProps) {
  if (!open) return null;
  return SHEET_FRAME.place(null, itemPickerSlot(props));
}
