export type CloseSize = 'panel' | 'inline';

export interface CloseButtonProps {
  /** The name a screen reader says ("Close", "Dismiss"). Never shown. */
  label?: string | undefined;
  /** `panel`: a 44 px button in a heading row (drawer, side panel). `inline`: a small X in a line of text (an alert). */
  size?: CloseSize | undefined;
  onClick: () => void;
  disabled?: boolean | undefined;
  /** The place's own hook (`drawer-close`, `side-panel-close`, `alert-close`): placement only, never the look. */
  class?: string | undefined;
}

/**
 * The pixel X (seven squares by seven) of a close button. Also the clear button of the bulk bar and the
 * held card's put-down, which are not close buttons of a panel and draw only the X.
 */
export function CloseGlyph() {
  return (
    <svg class="close-x" viewBox="0 0 7 7" aria-hidden="true" shape-rendering="crispEdges">
      <rect x="0" y="0" width="1" height="1" />
      <rect x="1" y="1" width="1" height="1" />
      <rect x="2" y="2" width="1" height="1" />
      <rect x="3" y="3" width="1" height="1" />
      <rect x="4" y="4" width="1" height="1" />
      <rect x="5" y="5" width="1" height="1" />
      <rect x="6" y="6" width="1" height="1" />
      <rect x="6" y="0" width="1" height="1" />
      <rect x="5" y="1" width="1" height="1" />
      <rect x="4" y="2" width="1" height="1" />
      <rect x="2" y="4" width="1" height="1" />
      <rect x="1" y="5" width="1" height="1" />
      <rect x="0" y="6" width="1" height="1" />
    </svg>
  );
}

/**
 * The one close button: a bare pixel X with a name for screen readers. Every panel that closes with an X
 * (the drawer, the side panel, the alert) draws this; its look is one rule set in `close-button.css`. The
 * caller's `class` places it (margin, hidden until focused) and never changes how it looks.
 */
export function CloseButton({
  label = 'Close',
  size = 'panel',
  onClick,
  disabled,
  class: extra,
}: CloseButtonProps) {
  return (
    <button
      type="button"
      class={`close-button close-${size}${extra === undefined ? '' : ` ${extra}`}`}
      aria-label={label}
      disabled={disabled === true}
      onClick={onClick}
    >
      <CloseGlyph />
    </button>
  );
}
