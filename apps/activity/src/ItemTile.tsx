import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { ItemCorners, ItemSprite } from './GearArt';
import type { GearItem } from './gear-types';
import { isFestivalBase } from './gear-view';
import type { ClickKeys } from './ui/multi-select';
import { InUseMark } from './ui/InUseMark';
import { SelectCheck } from './ui/SelectCheck';
import { CreatureFigure } from './ui/CreatureFigure';

/**
 * How a bag tile takes part in selecting several items (decisions.md, 2026-10-27, "Bulk selection replaces
 * marking"). Only the bag passes it; the item picker's tiles do not select. The list's gestures and the tile's role
 * come from `useSelectGrid` (through `buttonProps`).
 */
export interface TileChoice {
  /** This item is in the selection: a ring on the tile and a check in its checkbox. */
  chosen: boolean;
  /** A long press is being held on this tile: its cue plays. */
  holding: boolean;
  /** The checkbox in the top left corner was tapped or clicked (it starts the selection with this item, or toggles it). */
  onCheck: () => void;
  /** The checkbox's spoken name ("Select Kelp Cap"). */
  checkLabel: string;
}

/**
 * One item in an item grid: the one look for every grid of items (the creature page's item picker and the
 * Workshop bag). A square button, the item's art filling it, its rarity as the single edge (its colour and its
 * shape, `rarity-edge`), the slot icon and the item level together on a dark strip along the bottom, and at the top right the tick badge of an item in use (`InUseMark`) or the
 * small picture of another creature that wears it. `selected` lights it from inside with a light edge (the
 * item shown, or shown last); `blocked` dims an item that cannot be worn (or that another creature wears). A selected tile scrolls itself into view (when it is selected and again when its details
 * close), so a closed detail never leaves the player lost in a long grid.
 *
 * Selecting several (bag only, `choice`): the tile is an option of the grid's listbox, and the shared `SelectCheck`
 * sits beside its button in the top left corner (a tap on it toggles, a tap anywhere else on the tile opens the item's
 * card). A chosen tile gets a gold ring and a held one the hold cue (`item-tile.css`). The slot icon sits on the bottom
 * strip, so the checkbox never covers it. `buttonProps` carries the role and the pointer and key
 * handlers of `useSelectGrid` (long press, context menu, arrow keys) and `focusRef` hands the grid the button.
 */
export function ItemTile({
  item,
  label,
  selected,
  pressed = selected,
  blocked = false,
  inUse = false,
  wearer = null,
  fresh = false,
  choice,
  buttonProps,
  focusRef,
  onSelect,
}: {
  item: Pick<GearItem, 'baseId' | 'rarity' | 'itemLevel'>;
  /** The spoken name of the button (name, rarity, who wears it, why it is blocked). */
  label: string;
  /** Drawn as selected (and kept in view). */
  selected: boolean;
  /** `aria-pressed`: the item whose details are open (defaults to `selected`). */
  pressed?: boolean;
  blocked?: boolean;
  /** The item is worn now (or slotted, saved): the tick badge (`InUseMark`) at the top right. Say it in `label` too. */
  inUse?: boolean;
  /** The species of another creature that wears it: its small picture at the top right. Decoration: say who in `label`. */
  wearer?: string | null;
  /** A found piece not opened yet (taste CG08 B): the "New" mark at the top right. Say it in `label` too. */
  fresh?: boolean;
  /** The bag's multi-select; absent for a plain grid. */
  choice?: TileChoice | undefined;
  /** Extra attributes of the tile button (pointer, key and focus handlers, `tabIndex`). */
  buttonProps?: JSX.IntrinsicElements['button'] | undefined;
  /** Receives the tile button (and `null` when it goes). */
  focusRef?: ((el: HTMLButtonElement | null) => void) | undefined;
  onSelect: (keys: ClickKeys) => void;
}) {
  const button = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (selected && typeof button.current?.scrollIntoView === 'function') {
      button.current.scrollIntoView({ block: 'nearest' });
    }
  }, [selected, pressed]);
  const classes = ['item-tile', `rarity-${item.rarity}`, 'rarity-edge'];
  if (selected) classes.push('selected');
  if (blocked) classes.push('blocked');
  if (choice?.chosen === true) classes.push('chosen');
  if (choice?.holding === true) classes.push('holding');
  if (isFestivalBase(item.baseId)) classes.push('festival');
  const multi = choice !== undefined;
  return (
    <li class={multi ? 'item-cell' : undefined} {...(multi ? { role: 'presentation' } : {})}>
      <button
        type="button"
        {...buttonProps}
        ref={(el) => {
          button.current = el;
          focusRef?.(el);
        }}
        class={classes.join(' ')}
        {...(multi
          ? selected
            ? { 'aria-current': 'true' as const }
            : {}
          : { 'aria-pressed': pressed })}
        aria-label={label}
        draggable={false}
        onClick={(event) => {
          onSelect({
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            shiftKey: event.shiftKey,
          });
        }}
      >
        <ItemSprite baseId={item.baseId} scale={5} />
        {inUse && (
          <span class="item-tile-inuse" aria-hidden="true">
            <InUseMark />
          </span>
        )}
        {wearer !== null && (
          <CreatureFigure creature={{ species: wearer }} scale={2} class="item-tile-wearer" />
        )}
        {fresh && !inUse && wearer === null && (
          <span class="item-tile-new pix" aria-hidden="true">
            New
          </span>
        )}
        <ItemCorners level={item.itemLevel} baseId={item.baseId} />
      </button>
      {choice !== undefined && (
        <SelectCheck chosen={choice.chosen} label={choice.checkLabel} onCheck={choice.onCheck} />
      )}
    </li>
  );
}
