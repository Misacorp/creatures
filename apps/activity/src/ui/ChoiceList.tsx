import type { ComponentChildren, Ref } from 'preact';
import { CheckMark } from './CheckMark';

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
  /** For the one choice a picker anchors to. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** What the choice is, drawn before its words (a blueprint's piece, as in Plans). Leave it out for a choice of words only. */
  picture?: ComponentChildren;
}) {
  const words = (
    <>
      <strong>
        {label}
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
          picture === undefined ? undefined : 'has-pic',
        ]
          .filter((c) => c !== undefined && c !== '')
          .join(' ')}
        {...(selected === undefined ? {} : { 'aria-pressed': selected })}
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
