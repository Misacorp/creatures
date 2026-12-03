import type { ComponentChildren, Ref } from 'preact';
import { CheckMark } from './CheckMark';
import { InUseMark } from './InUseMark';
import { LockIcon } from './Slot';

/**
 * A short list of big choice buttons that each say what they do (a mystery room's two options, the camp's
 * moves, its keepsakes). Put `ChoiceButton`s inside; `label` names the list for assistive technology.
 */
export function ChoiceList({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <ul class="choice-list" aria-label={label}>
      {children}
    </ul>
  );
}

/**
 * One choice: its name and, under it, a line saying exactly what it does. The list sits in a pixel panel (the
 * card's `.pix-panel` gives the name its font); the line is reading text (`.prose`). `class` adds a state to
 * the button (the camp's knocked-out creature). The words are content or the player's own: text.
 */
export function ChoiceButton({
  label,
  line,
  disabled,
  onClick,
  class: extra,
  selected,
  inUse,
  locked = false,
  buttonRef,
  picture,
}: {
  label: ComponentChildren;
  /** What it does: plain text, or text with `KeywordText` chips in it (a Knack's). */
  line?: ComponentChildren;
  disabled: boolean;
  onClick: () => void;
  class?: string;
  /**
   * The choice that is picked now (a picker that shows what is saved): a gold ring and a check after the name,
   * and `aria-pressed` for assistive technology. Leave it out where the choices are actions, not a pick.
   */
  selected?: boolean;
  /**
   * The choice that is in use now (saved, worn, in the team): the tick badge in its corner (`InUseMark`, the one "in use" mark) and
   * `aria-pressed`. Not a ring: the ring is "picked" (`selected`).
   */
  inUse?: boolean;
  /**
   * The choice cannot be changed now (a Knack of a creature that has fought this weekend): greyed with the same padlock as a
   * locked slot, still readable, and `aria-disabled`. A tap still reaches `onClick`, so the caller can say why.
   */
  locked?: boolean;
  /** For the one choice a picker anchors to. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** What the choice is, drawn before its words (a blueprint's piece, as in Plans). Leave it out for a choice of words only. */
  picture?: ComponentChildren;
}) {
  const words = (
    <>
      {inUse === true && <InUseMark label="In use" />}
      <strong>
        {label}
        {locked && <LockIcon class="choice-lock" />}
        {selected === true && (
          <span class="choice-check">
            {' '}
            <CheckMark />
          </span>
        )}
      </strong>
      {line !== undefined && (
        <>
          {' '}
          <span class="prose">{line}</span>
        </>
      )}
    </>
  );
  return (
    <li>
      <button
        type="button"
        {...(buttonRef === undefined ? {} : { ref: buttonRef })}
        class={[
          'choice',
          extra,
          selected === true ? 'selected' : undefined,
          locked ? 'choice-locked' : undefined,
          picture === undefined ? undefined : 'has-pic',
        ]
          .filter((c) => c !== undefined && c !== '')
          .join(' ')}
        {...(selected === undefined && inUse === undefined
          ? {}
          : { 'aria-pressed': selected === true || inUse === true })}
        {...(locked ? { 'aria-disabled': true } : {})}
        disabled={disabled}
        onClick={onClick}
      >
        {picture === undefined ? (
          words
        ) : (
          <>
            <span class="choice-pic" aria-hidden="true">
              {picture}
            </span>
            <span class="choice-text">{words}</span>
          </>
        )}
      </button>
    </li>
  );
}
