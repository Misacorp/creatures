import type { PickerOption } from '../roster-picker';
import { CreatureList } from './CreatureList';
import { Drawer } from './Drawer';
import { recommendedBadge } from './SuggestMark';

interface RosterPickerProps {
  /** The dialog's name, which also heads it ("Choose a creature for Middle, lane 3"). */
  title: string;
  /** One short note beside the title ("2 / 3 placed"). Without one, no line is drawn. */
  status?: string;
  options: readonly PickerOption[];
  /** What an option says for a creature that is placed already ("On the board · moves here"). */
  placedNote: string;
  /** Show each option's line about what it would do in the slot (the effect preview). */
  showEffects: boolean;
  /** Put each option's reason ("Away", "On a job") at the right of its row (see `CreatureList`). */
  reasonSide?: boolean;
  /** The slot that opened it: focus goes back there when it closes. */
  anchor: () => HTMLElement | null;
  onPick: (creatureId: string) => void;
  onClose: () => void;
}

/** A status up to this many characters is a count that fits beside the title; longer is a sentence. */
export const STATUS_BESIDE_MAX = 20;

/**
 * The creature picker of the Raid Roster and the dungeon team: a `Drawer` with a listbox of the player's
 * creatures (`CreatureList`, which says what each option shows).
 */
export function RosterPicker(props: RosterPickerProps) {
  // A short count ("1 / 3 placed") sits beside the title; a sentence has its own line under it.
  const short = props.status !== undefined && props.status.length <= STATUS_BESIDE_MAX;
  return (
    <Drawer
      open
      title={props.title}
      meta={short ? props.status : undefined}
      toolbar={
        props.status !== undefined && !short ? (
          <p class="muted small roster-status">{props.status}</p>
        ) : undefined
      }
      class="roster-picker"
      returnFocusTo={props.anchor()}
      onClose={props.onClose}
    >
      <CreatureList
        options={props.options}
        selection={{ mode: 'pick', onPick: props.onPick }}
        placedNote={props.placedNote}
        badge={recommendedBadge}
        chips={false}
        showEffects={props.showEffects}
        {...(props.reasonSide === true ? { reasonSide: true } : {})}
      />
    </Drawer>
  );
}
