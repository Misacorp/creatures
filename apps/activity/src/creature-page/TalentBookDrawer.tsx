import type { Creature } from '../api';
import { creatureName } from '../game';
import { TalentChip } from '../TalentChip';
import { bookRows } from '../talent-view';
import { resourceCount, resourceMark } from '../resource-count';
import { CountBadge } from '../ui/CountBadge';
import { InUseMark } from '../ui/InUseMark';
import { StepBody } from '../valley/PanelStep';
import { SHEET_FRAME, type PickerSlot } from './picker-frame';
import { resourceName } from '@creatures/game';

export interface TalentBookDrawerProps {
  open: boolean;
  onClose: () => void;
  creature: Creature;
  /** The talent slot that was tapped: every button puts a talent into this one. */
  slot: number;
  /** What slotting from the book costs (the server's number). */
  bookSlotBait: number;
  /** The player's Bait now. */
  bait: number;
  busy: boolean;
  onSlot: (creature: Creature, talentId: string, golden: boolean, slot: number) => void;
  returnFocusTo?: HTMLElement | null;
}

/** Where a book talent stands against the tapped slot. */
type Where = 'here' | 'free' | 'elsewhere';

const ORDER: Readonly<Record<Where, number>> = { here: 0, free: 1, elsewhere: 2 };

const idleAtEnd = (idle: boolean, where: Where): number => (idle && where === 'free' ? 1 : 0);

/** Where a book talent that sits in slot `inSlot` (null: in none) stands against the tapped slot. */
function whereOf(inSlot: number | null, tapped: number): Where {
  if (inSlot === null) return 'free';
  return inSlot === tapped ? 'here' : 'elsewhere';
}

/**
 * The Talent Book in a Drawer, for the slot that was tapped. Slots are equivalent, so a talent is either
 * in this slot (lit, with a "Slot N" mark and no button), free (a "Use · 10 Bait" button that puts it into
 * this slot) or already in another slot (greyed out with that slot's mark and no button: it is not moved
 * from here). When the Bait is short the free rows' buttons are off and one plain line says so. Every word
 * about a talent is the server's, drawn as text.
 */
export function TalentBookContent({
  onClose,
  creature,
  slot,
  bookSlotBait,
  bait,
  busy,
  onSlot,
  backHead = true,
}: TalentBookContentProps) {
  const rows = bookRows(creature)
    .map((row) => ({
      row,
      where: whereOf(row.slot, slot),
    }))
    // This slot's own talent first, then the free ones, then those that sit in another slot; a talent that does
    // nothing for this creature goes last of all (its button is greyed).
    .sort(
      (a, b) =>
        idleAtEnd(a.row.entry.idle, a.where) - idleAtEnd(b.row.entry.idle, b.where) ||
        ORDER[a.where] - ORDER[b.where],
    );
  const afford = bait >= bookSlotBait;
  const anyFree = rows.some((r) => r.where === 'free');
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
          {rows.map(({ row, where }) => {
            const { entry } = row;
            return (
              <li
                key={`${entry.id}-${entry.golden ? 'g' : 'n'}`}
                class={`book-entry ${where === 'here' ? 'in-use' : where === 'elsewhere' ? 'elsewhere' : 'available'}`}
              >
                <div class="book-talent">
                  <TalentChip talent={entry} about />
                </div>
                {row.slot !== null && (
                  <span class="book-slot-mark">
                    {where === 'here' ? (
                      <InUseMark label="In use, " />
                    ) : (
                      <span class="visually-hidden">Already in </span>
                    )}
                    Slot {row.slot}
                  </span>
                )}
                {where === 'free' && (
                  <button
                    type="button"
                    class="book-use"
                    disabled={busy || !afford || entry.idle}
                    aria-label={`Put ${entry.name} in slot ${String(slot)} for ${String(bookSlotBait)} ${resourceName('bait')}`}
                    onClick={() => {
                      onSlot(creature, entry.id, entry.golden, slot);
                    }}
                  >
                    Use{' · '}
                    <CountBadge {...resourceCount('bait', bookSlotBait)} size="inline" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!afford && anyFree && (
        <p class="muted small book-short">
          Not enough <CountBadge {...resourceMark('bait')} size="inline" />.
        </p>
      )}
    </StepBody>
  );
}

/** What the content takes: the drawer's props less the sheet's own (`open`, the focus to give back), and whether it draws its Back head. */
export type TalentBookContentProps = Omit<TalentBookDrawerProps, 'open' | 'returnFocusTo'> & {
  backHead?: boolean;
};

/** The Talent Book as a `PickerSlot`, for a frame to place (a sheet over a page, or a step of a canvas drawer). */
export function talentBookSlot({
  returnFocusTo,
  ...props
}: Omit<TalentBookDrawerProps, 'open'>): PickerSlot {
  return {
    title: 'Talent Book',
    meta: `Slot ${String(props.slot)}`,
    sheetClass: 'book-drawer',
    onClose: props.onClose,
    returnFocusTo,
    content: (backHead) => <TalentBookContent {...props} backHead={backHead} />,
  };
}

/** The Talent Book as a bottom sheet (a page's frame, `SHEET_FRAME`). */
export function TalentBookDrawer({ open, ...props }: TalentBookDrawerProps) {
  if (!open) return null;
  return SHEET_FRAME.place(null, talentBookSlot(props));
}
