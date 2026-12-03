import type { ComponentChildren, Ref } from 'preact';
import { LockIcon, type SlotState } from './Slot';

/**
 * One slot as a tile with an icon (taste CG03, `SLOT_SHAPE` B): the one shape for a creature's Knack, gear and talents. Filled it holds
 * its icon (an item's picture, a glyph); empty it is a dashed tile with a plus; locked it is a padlock over the level it opens at ("Lv 13").
 * The caption under it names what is in it (or the slot, when empty or locked). It is a button when it can be tapped. The words in the label
 * say the state, never the colour alone. It takes a configuration, not a place: the owner puts tiles in a `SlotTileRow`.
 */
export function SlotTile({
  state,
  label,
  caption,
  children,
  opensAt,
  golden = false,
  onClick,
  expanded,
  buttonRef,
  disabled = false,
}: {
  state: SlotState;
  /** What a screen reader says: the slot, what is in it, and (for a tappable one) what a tap does. */
  label: string;
  /** The words under the tile: what is in it, or the slot's own name. Plain text. */
  caption: string;
  /** Filled: the icon. */
  children?: ComponentChildren;
  /** Locked: the level it opens at. */
  opensAt?: number | undefined;
  /** A golden talent: the gold look. */
  golden?: boolean;
  onClick?: ((event: MouseEvent) => void) | undefined;
  /** Whether the popover or drawer it opens is open now (`aria-expanded`). */
  expanded?: boolean | undefined;
  buttonRef?: Ref<HTMLButtonElement> | undefined;
  disabled?: boolean;
}) {
  const classes = `slot-tile ${state}${golden ? ' golden' : ''}`;
  const inside =
    state === 'locked' ? (
      <>
        <LockIcon />
        <span class="slot-tile-level pix">Lv {opensAt}</span>
      </>
    ) : state === 'empty' ? (
      <span class="slot-tile-plus pix" aria-hidden="true">
        +
      </span>
    ) : (
      <span class="slot-tile-icon">{children}</span>
    );
  const cap = (
    <span class="slot-tile-caption pix" aria-hidden="true">
      {caption}
    </span>
  );
  if (state === 'locked' || onClick === undefined) {
    return (
      <span class="slot-tile-cell">
        <span class={classes} role="img" aria-label={label}>
          {inside}
        </span>
        {cap}
      </span>
    );
  }
  return (
    <span class="slot-tile-cell">
      <button
        type="button"
        class={classes}
        {...(buttonRef === undefined ? {} : { ref: buttonRef })}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={expanded === true}
        disabled={disabled}
        onClick={onClick}
      >
        {inside}
      </button>
      {cap}
    </span>
  );
}

/** The tiles of one kind of slot, side by side and left-aligned. `label` names the group for screen readers. */
export function SlotTileRow({
  label,
  tiles,
}: {
  label: string;
  tiles: readonly ComponentChildren[];
}) {
  return (
    <ul class="slot-tiles" aria-label={label}>
      {tiles.map((tile, index) => (
        <li key={index}>{tile}</li>
      ))}
    </ul>
  );
}
