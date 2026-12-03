import type { Creature } from '../api';
import { creatureName } from '../game';
import { talentViewOf, type BookTalentV2, type CreatureV2 } from '../combat-v2-view';
import { TalentChip } from '../TalentChip';
import { resourceCount, resourceMark } from '../resource-count';
import { CountBadge } from '../ui/CountBadge';
import { InUseMark } from '../ui/InUseMark';
import { StepBody } from '../valley/PanelStep';
import { SHEET_FRAME, type PickerSlot } from './picker-frame';
import { resourceName } from '@creatures/game';

export interface TalentBookV2DrawerProps {
  open: boolean;
  onClose: () => void;
  creature: Creature;
  v2: CreatureV2;
  /** The talent slot that was tapped: a talent put in goes into this one. */
  slot: number;
  /** The player's Bait now. */
  bait: number;
  busy: boolean;
  /** Learns a talent of the line's book for Bait (once per creature). */
  onLearn: (creature: Creature, talentId: string) => void;
  /** Puts a learned talent into a slot (free), or (`null`) takes it out of its slot. */
  onSlot: (creature: Creature, talentId: string, slot: number | null) => void;
  returnFocusTo?: HTMLElement | null | undefined;
}

/** Where a book talent stands against the tapped slot. */
type Where = 'here' | 'learned' | 'elsewhere' | 'new';

const ORDER: Readonly<Record<Where, number>> = { here: 0, learned: 1, elsewhere: 2, new: 3 };

/** A talent still to learn that does nothing for this creature goes after every other row (and its Learn button is greyed). */
const idleAtEnd = (entry: BookTalentV2, where: Where): number =>
  entry.idle && where === 'new' ? 1 : 0;

function whereOf(entry: BookTalentV2, tapped: number): Where {
  if (!entry.learned) return 'new';
  if (entry.slot === null) return 'learned';
  return entry.slot === tapped ? 'here' : 'elsewhere';
}

/**
 * The line's Talent Book under combat v2 (R20), in a Drawer, for the slot that was tapped. The book is the
 * line's whole pool in its own order. A talent this creature has learned is free to swap: in this slot it is lit
 * with a "Slot N" mark and "Take out"; learned and in no slot it has "Use"; in another slot it has "Move here". One it
 * has not learned has "Learn" with its Bait price (once per creature; learning does not slot it). When the Bait
 * is short the Learn buttons are off and one plain line says so. Golden talents shimmer gold. Every word about a
 * talent is the server's, drawn as text with its keywords as chips.
 */
export function TalentBookV2Content({
  onClose,
  creature,
  v2,
  slot,
  bait,
  busy,
  onLearn,
  onSlot,
  backHead = true,
}: TalentBookV2ContentProps) {
  const { book, learnBait } = v2.talentsV2;
  // This slot's talent first, then the learned ones, then those in another slot, then the ones to learn; the
  // line's own order inside each group (the sort is stable).
  const rows = book
    .map((entry) => ({ entry, where: whereOf(entry, slot) }))
    .sort(
      (a, b) =>
        idleAtEnd(a.entry, a.where) - idleAtEnd(b.entry, b.where) ||
        ORDER[a.where] - ORDER[b.where],
    );
  const afford = bait >= learnBait;
  const anyNew = rows.some((r) => r.where === 'new');
  return (
    <StepBody
      title="Talent Book"
      backLabel={`to ${creatureName(creature)}`}
      onBack={onClose}
      showHeader={backHead}
      focusBack={backHead}
    >
      {rows.length === 0 ? (
        <p class="muted ip-none">The book is empty.</p>
      ) : (
        <ul class="book-list">
          {rows.map(({ entry, where }) => (
            <li key={entry.id} class={`book-entry ${where === 'here' ? 'in-use' : 'available'}`}>
              <div class="book-talent">
                <TalentChip talent={talentViewOf(entry)} />
              </div>
              {entry.slot !== null && (
                <span class="book-slot-mark">
                  {where === 'here' ? (
                    <InUseMark label="In use, " />
                  ) : (
                    <span class="visually-hidden">Already in </span>
                  )}
                  Slot {entry.slot}
                </span>
              )}
              {where === 'new' && (
                <button
                  type="button"
                  class="book-use"
                  disabled={busy || !afford || entry.idle}
                  aria-label={`Learn ${entry.name} for ${String(learnBait)} ${resourceName('bait')}`}
                  onClick={() => {
                    onLearn(creature, entry.id);
                  }}
                >
                  Learn{' · '}
                  <CountBadge {...resourceCount('bait', learnBait)} size="inline" />
                </button>
              )}
              {where === 'learned' && (
                <button
                  type="button"
                  class="book-use"
                  disabled={busy}
                  aria-label={`Put ${entry.name} in slot ${String(slot)}`}
                  onClick={() => {
                    onSlot(creature, entry.id, slot);
                  }}
                >
                  Use
                </button>
              )}
              {where === 'elsewhere' && (
                <button
                  type="button"
                  class="book-use"
                  disabled={busy}
                  aria-label={`Move ${entry.name} to slot ${String(slot)}`}
                  onClick={() => {
                    onSlot(creature, entry.id, slot);
                  }}
                >
                  Move here
                </button>
              )}
              {where === 'here' && (
                <button
                  type="button"
                  class="book-use"
                  disabled={busy}
                  aria-label={`Take ${entry.name} out of slot ${String(slot)}`}
                  onClick={() => {
                    onSlot(creature, entry.id, null);
                  }}
                >
                  Take out
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!afford && anyNew && (
        <p class="muted small book-short">
          Not enough <CountBadge {...resourceMark('bait')} size="inline" />.
        </p>
      )}
    </StepBody>
  );
}

/** What the content takes: the drawer's props less the sheet's own (`open`, the focus to give back), and whether it draws its Back head. */
export type TalentBookV2ContentProps = Omit<TalentBookV2DrawerProps, 'open' | 'returnFocusTo'> & {
  backHead?: boolean;
};

/** The Talent Book as a `PickerSlot`, for a frame to place (a sheet over a page, or a step of a canvas drawer). */
export function talentBookV2Slot({
  returnFocusTo,
  ...props
}: Omit<TalentBookV2DrawerProps, 'open'>): PickerSlot {
  return {
    title: 'Talent Book',
    meta: `Slot ${String(props.slot)}`,
    sheetClass: 'book-drawer',
    onClose: props.onClose,
    returnFocusTo,
    content: (backHead) => <TalentBookV2Content {...props} backHead={backHead} />,
  };
}

/** The Talent Book as a bottom sheet (a page's frame, `SHEET_FRAME`). */
export function TalentBookV2Drawer({ open, ...props }: TalentBookV2DrawerProps) {
  if (!open) return null;
  return SHEET_FRAME.place(null, talentBookV2Slot(props));
}
