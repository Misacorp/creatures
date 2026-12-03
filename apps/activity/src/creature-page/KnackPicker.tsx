import type { Ref } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Creature } from '../api';
import { plainText, savedKnack, type CreatureV2 } from '../combat-v2-view';
import { creatureName } from '../game';
import { Alert } from '../ui/Alert';
import { ChoiceButton, ChoiceList } from '../ui/ChoiceList';
import { KeywordText } from '../ui/KeywordText';
import { Slot, SlotRow } from '../ui/Slot';
import { StepBody } from '../valley/PanelStep';
import { SHEET_FRAME, type PickerSlot } from './picker-frame';

/** What saving a Knack came to: it is saved, the creature has fought this weekend (a locked answer), or it did not work. */
export type KnackSaved = 'saved' | 'locked' | 'failed';

/** The words of a locked Knack: it has fought this weekend (R11). */
export const KNACK_LOCKED_TEXT = 'This creature has fought this weekend, so its Knack is locked.';

/**
 * The Knack picker's content: the Knacks the creature knows, each with its name and its text (keywords as chips), then "None". The saved
 * one wears the tick badge (in use). A pick saves right away (a free choice, no confirm): `onClose` is called when it is saved, and the
 * content stays with a plain line when the creature is locked or the save failed. Once the server has said it is locked, the rows are
 * greyed with the slots' padlock and a tap says why again; the server decides every save. Built on `ChoiceList`, the pattern of the camp's keepsakes.
 * It is a step (`StepBody`); whoever places it frames it (`picker-frame`): `backHead` draws its Back head, a sheet leaves it to its own
 * heading.
 */
export function KnackChoices({
  onClose,
  creature,
  v2,
  busy,
  onPick,
  backHead = true,
  initialNote = null,
}: {
  /** Back, and what happens once a pick is saved. */
  onClose: () => void;
  creature: Creature;
  v2: CreatureV2;
  busy: boolean;
  /** Saves the pick (`null`: none) and says how it went. */
  onPick: (knack: string | null) => Promise<KnackSaved>;
  backHead?: boolean;
  /** A note it opens with (the workbench shows a locked one). */
  initialNote?: KnackSaved | null;
}) {
  const [note, setNote] = useState<KnackSaved | null>(initialNote);
  const [saving, setSaving] = useState(false);

  async function pick(knack: string | null): Promise<void> {
    setSaving(true);
    setNote(null);
    const result = await onPick(knack);
    setSaving(false);
    if (result === 'saved') onClose();
    else setNote(result);
  }

  const off = busy || saving;
  const locked = v2.knackLocked || note === 'locked';
  return (
    <StepBody
      title="Knack"
      backLabel={`to ${creatureName(creature)}`}
      onBack={onClose}
      showHeader={backHead}
      focusBack={backHead}
    >
      <div class="dr-stack pix-panel">
        <ChoiceList label="Knacks">
          {v2.knownKnacks.map((knack) => (
            <ChoiceButton
              key={knack.id}
              label={knack.name}
              line={<KeywordText text={knack.text} help={false} />}
              inUse={v2.knack === knack.id}
              locked={locked}
              disabled={off}
              onClick={() => {
                if (locked) setNote('locked');
                else void pick(knack.id);
              }}
            />
          ))}
          <ChoiceButton
            label="None"
            line="It fights without a Knack."
            inUse={savedKnack(v2) === null}
            locked={locked}
            disabled={off}
            onClick={() => {
              if (locked) setNote('locked');
              else void pick(null);
            }}
          />
        </ChoiceList>
        {note === 'locked' && <Alert level="warning">{KNACK_LOCKED_TEXT}</Alert>}
        {note === 'failed' && <Alert level="alert">That did not save. Try again.</Alert>}
      </div>
    </StepBody>
  );
}

/** The Knack picker as a bottom sheet (a page's frame, `SHEET_FRAME`): `KnackChoices` under the sheet's heading. */
export function KnackPicker({
  open,
  onClose,
  creature,
  v2,
  busy,
  onPick,
  returnFocusTo,
  initialNote = null,
}: {
  open: boolean;
  onClose: () => void;
  creature: Creature;
  v2: CreatureV2;
  busy: boolean;
  onPick: (knack: string | null) => Promise<KnackSaved>;
  returnFocusTo?: HTMLElement | null | undefined;
  initialNote?: KnackSaved | null;
}) {
  if (!open) return null;
  return SHEET_FRAME.place(
    null,
    knackSlot({ onClose, creature, v2, busy, onPick, returnFocusTo, initialNote }),
  );
}

/** The Knack picker as a `PickerSlot`, for a frame to place. */
export function knackSlot({
  onClose,
  creature,
  v2,
  busy,
  onPick,
  returnFocusTo,
  initialNote = null,
}: {
  onClose: () => void;
  creature: Creature;
  v2: CreatureV2;
  busy: boolean;
  onPick: (knack: string | null) => Promise<KnackSaved>;
  returnFocusTo?: HTMLElement | null | undefined;
  initialNote?: KnackSaved | null;
}): PickerSlot {
  return {
    title: 'Knack',
    meta: creatureName(creature),
    sheetClass: 'knack-drawer',
    onClose,
    returnFocusTo,
    content: (backHead) => (
      <KnackChoices
        onClose={onClose}
        creature={creature}
        v2={v2}
        busy={busy}
        onPick={onPick}
        backHead={backHead}
        initialNote={initialNote}
      />
    ),
  };
}

/**
 * The Knack's one slot, in the box of a creature's talent slots: the Knack's name and text, or "None". With `pick` it is a button (a tap
 * asks for the picker); without it the box is read-only, and the Knack's keywords explain themselves (the raid's locked board, another
 * player's creature).
 */
export function KnackSlotRow({
  saved,
  pick,
}: {
  /** The text is optional: another player's creature shows its Knack's name only (the board sends no text). */
  saved: { name: string; text?: string | undefined } | null;
  pick?: { buttonRef: Ref<HTMLButtonElement>; expanded: boolean; onTap: () => void };
}) {
  const label =
    saved === null
      ? 'Knack: none'
      : saved.text === undefined
        ? `Knack: ${saved.name}`
        : `Knack: ${saved.name}, ${plainText(saved.text)}`;
  const props = {
    kind: 'talent' as const,
    label: pick === undefined ? label : `${label}. ${saved === null ? 'Choose one' : 'Change'}`,
    ...(pick === undefined
      ? {}
      : { buttonRef: pick.buttonRef, expanded: pick.expanded, onClick: pick.onTap }),
  };
  return (
    <SlotRow
      label="Knack"
      slots={[
        saved === null ? (
          <Slot {...props} state="empty" name="None" />
        ) : (
          <Slot {...props} state="filled">
            <span class="knack-slot">
              <strong class="knack-name pix">{saved.name}</strong>
              {saved.text !== undefined && (
                <span class="knack-text prose">
                  <KeywordText text={saved.text} help={pick === undefined} />
                </span>
              )}
            </span>
          </Slot>
        ),
      ]}
    />
  );
}

/**
 * The Knack section's one slot (the page's, the raid configurator's): the saved Knack's name and text, or "None",
 * in the same box as a creature's talent slots, and a tap opens the picker. Without `onPick` it is read-only
 * (the raid is locked): the same box, not a button.
 */
export function KnackSection({
  creature,
  v2,
  busy,
  onPick,
  initialOpen = false,
  initialNote = null,
  openNow,
  onOpen,
}: {
  creature: Creature;
  v2: CreatureV2;
  busy: boolean;
  /** Saves a pick; absent: the Knack can be seen and not changed. */
  onPick?: ((knack: string | null) => Promise<KnackSaved>) | undefined;
  /** The picker is open at the start (the workbench). */
  initialOpen?: boolean;
  initialNote?: KnackSaved | null;
  /**
   * The owner draws the picker (the configurator, which puts it where its frame says): the slot only says it was tapped
   * and, with `openNow`, that its picker is up. Without `onOpen` the section opens its own sheet.
   */
  onOpen?: ((button: HTMLButtonElement | null) => void) | undefined;
  openNow?: boolean;
}) {
  const [ownOpen, setOwnOpen] = useState(initialOpen);
  const open = onOpen === undefined ? ownOpen : openNow === true;
  const opener = useRef<HTMLButtonElement>(null);
  const saved = savedKnack(v2);
  const canPick = onPick !== undefined && v2.knownKnacks.length > 0;
  return (
    <>
      <KnackSlotRow
        saved={saved}
        {...(canPick
          ? {
              pick: {
                buttonRef: opener,
                expanded: open,
                onTap: () => {
                  if (onOpen === undefined) setOwnOpen(true);
                  else onOpen(opener.current);
                },
              },
            }
          : {})}
      />
      {canPick && open && onOpen === undefined && (
        <KnackPicker
          open
          onClose={() => {
            setOwnOpen(false);
          }}
          creature={creature}
          v2={v2}
          busy={busy}
          onPick={onPick}
          returnFocusTo={opener.current}
          initialNote={initialNote}
        />
      )}
    </>
  );
}
