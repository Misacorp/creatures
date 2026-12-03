import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

/**
 * The top of a drill-in view (a choice that opens inside the same drawer or card, never a layer over it): "‹ Back"
 * at the top left, then the view's title. `backLabel` is what Back goes back to, said only to screen readers
 * ("to the item": the button is then "‹ Back to the item"). Put the Escape handling on the view around it
 * (`onDrillKey`): the head only draws. `level` is the title's heading level (3 in a drawer; 4 under a card's
 * own heading). `scroll` brings the head to the top of the screen when the view opens (a drawer view that
 * was entered scrolled down); `focus` puts the focus on Back (the button that opened the view is gone, so
 * Escape would otherwise have nothing to hear it). The title is text; an empty one draws no heading (a drawer's first step, whose
 * drawer already carries the name: the head then shows only its Back, which a canvas drawer leaves out). `word` is the button's visible word
 * ("Back" unless a page is opened from the valley, whose way back says "Valley"). `children` sit at the right of the same row
 * (a step's flip arrows, `FlipNav` `compact`): one head per step, never a second row of controls under it.
 */
export function DrillHead({
  title,
  onBack,
  backLabel,
  level = 3,
  scroll = false,
  focus = false,
  disabled = false,
  word = 'Back',
  leaves = false,
  step = false,
  children,
}: {
  title: string;
  onBack: () => void;
  backLabel: string;
  level?: 3 | 4;
  scroll?: boolean;
  focus?: boolean;
  disabled?: boolean;
  word?: string;
  /**
   * Back leaves the whole view (a wizard's first step): marked on the head so a canvas drawer, which has its own X, can leave
   * the Back out (`views/canvas.css`). A page keeps drawing it.
   */
  leaves?: boolean;
  /**
   * This head is a step's own (an item's card, "Equip on", a creature's page, a picker): inside a canvas panel it replaces the
   * panel's title row and stays in view while the body scrolls (`canvas.css`). Leave off for a head nested for another reason.
   */
  step?: boolean;
  /** At the right end of the head row (the flip arrows). */
  children?: ComponentChildren;
}) {
  const head = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (scroll) head.current?.scrollIntoView?.({ block: 'start' });
    if (focus) back.current?.focus({ preventScroll: true });
  }, []);
  const Title = level === 3 ? 'h3' : 'h4';
  return (
    <div
      ref={head}
      class={title === '' ? 'drill-head drill-head-bare' : 'drill-head'}
      data-leaves={leaves ? 'yes' : undefined}
      data-step-head={step ? 'yes' : undefined}
    >
      <button
        ref={back}
        type="button"
        class="ghost cp-back drill-back"
        disabled={disabled}
        onClick={onBack}
      >
        <span aria-hidden="true">‹</span> {word}
        <span class="visually-hidden"> {backLabel}</span>
      </button>
      {title !== '' && <Title class="drill-title">{title}</Title>}
      {children !== undefined && children !== null && children !== false && (
        <div class="drill-head-end">{children}</div>
      )}
    </div>
  );
}
