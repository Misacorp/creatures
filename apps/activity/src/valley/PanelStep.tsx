/**
 * A step inside a panel (`docs/design/ux-patterns.md`, "A place is a canvas": no sheet over a drawer). `StepHold` draws a panel's list
 * and, when there is a step, the step in its place: the list stays mounted (its filter, its selection) but hidden, and its scroll
 * is put back when the step goes. `StepBody` is the step's frame: the Back head, what the step shows, and a pinned footer.
 */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { DrillHead } from '../ui/DrillHead';
import { onDrillKey } from '../ui/drill-keys';
import { keyboardHasFocus } from '../ui/focus-return';
import { FlipLive, FlipNav } from '../ui/Flipper';
import { handleFlipKey } from '../ui/flip-keys';
import type { FlipProps } from '../ui/flip-logic';
import { PanelBody } from './PlaceCanvas';

export function StepHold({
  list,
  step,
}: {
  list: ComponentChildren;
  step: ComponentChildren | null;
}) {
  const holder = useRef<HTMLDivElement | null>(null);
  const kept = useRef({
    top: 0,
    opener: null as HTMLElement | null,
    byKeyboard: false,
    open: false,
  });
  const open = step !== null && step !== undefined && step !== false;
  if (open && !kept.current.open) {
    // The step is about to replace the list: note where it was scrolled and what the player used to open the step.
    kept.current.top = holder.current?.querySelector('.pc-scroll')?.scrollTop ?? 0;
    const active =
      typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
    kept.current.opener = active ?? null;
    kept.current.byKeyboard = typeof document !== 'undefined' && keyboardHasFocus();
  }
  useLayoutEffect(() => {
    const was = kept.current.open;
    kept.current.open = open;
    if (open || !was) return;
    const scroll = holder.current?.querySelector('.pc-scroll');
    if (scroll) scroll.scrollTop = kept.current.top;
    const back = kept.current.opener;
    if (kept.current.byKeyboard && back !== null && back.isConnected) {
      back.focus({ preventScroll: true });
    }
  }, [open]);
  return (
    <>
      <div class="ps-list" ref={holder} hidden={open}>
        {list}
      </div>
      {open && step}
    </>
  );
}

/** One step's frame: the Back head (Escape goes back too), the content that scrolls, and the footer pinned under it. */
export function StepBody({
  title,
  backLabel,
  onBack,
  end,
  footer,
  focusBack = false,
  showHeader = true,
  onKeys,
  children,
}: {
  title: string;
  backLabel: string;
  onBack: () => void;
  /** At the right end of the Back head, in its row (an item's flip arrows): one head per step. */
  end?: ComponentChildren;
  footer?: ComponentChildren;
  focusBack?: boolean;
  /** Draws the Back head (Back and the title); off, the step starts with its content (Escape still goes back). */
  showHeader?: boolean;
  /** Keys the step takes before Escape does (an item's Left and Right flip). */
  onKeys?: ((event: KeyboardEvent) => void) | undefined;
  children: ComponentChildren;
}) {
  return (
    <PanelBody footer={footer}>
      <div
        class="wizard dr-stack ps-step"
        onKeyDown={(event) => {
          onKeys?.(event);
          onDrillKey(onBack)(event);
        }}
      >
        {showHeader && (
          <DrillHead title={title} backLabel={backLabel} onBack={onBack} focus={focusBack} step>
            {end}
          </DrillHead>
        )}
        {children}
      </div>
    </PanelBody>
  );
}

/** What a card draws around its content: plain switches, set by whoever places the card (the caller knows, the card does not). */
export interface CardChrome {
  /** The Back head and the title at the top of the card. */
  showHeader: boolean;
  /** The Prev / Next row (the flip arrows keep working without it). */
  showPager: boolean;
}

/** In the other drawer, whose X, Escape and heading already do what the head does, and whose list stays in view to pick the next item. */
export const CARD_BESIDE: CardChrome = { showHeader: false, showPager: false };
/** In place of the list (a phone's page, or the one drawer): the way back and the way to the next item are the card's own. */
export const CARD_IN_PLACE: CardChrome = { showHeader: true, showPager: true };

/**
 * An item's card as a step of the bag's drawer or page: one head, Back at the left with the step's name and the flip arrows at the
 * right (Left and Right flip too), then the card. `showHeader` off when a view of the card ("Equip on") draws its own head in its place.
 */
export function ItemStep({
  flip,
  onBack,
  showHeader = true,
  showPager = true,
  title = '',
  backLabel = 'to the bag',
  footer,
  children,
}: {
  flip?: FlipProps | undefined;
  onBack: () => void;
  /** The Back head and the "Item" title. */
  showHeader?: boolean;
  /** The Prev / Next row; the arrow keys flip either way. */
  showPager?: boolean;
  /** The Back head's title; none by default (the card below names the item). */
  title?: string;
  /** What Back names ("to the bag"). */
  backLabel?: string;
  /** Pinned under the card (a picker's Equip). */
  footer?: ComponentChildren;
  children: ComponentChildren;
}) {
  const live = flip !== undefined && flip.paused !== true;
  const pager = flip !== undefined && flip.paused !== true && showPager && flip.count > 1;
  return (
    <StepBody
      title={title}
      backLabel={backLabel}
      footer={footer}
      onBack={onBack}
      showHeader={showHeader}
      onKeys={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') handleFlipKey(event, flip);
      }}
      end={pager && flip !== undefined && <FlipNav flip={flip} compact />}
    >
      {children}
      {live && <FlipLive flip={flip} />}
    </StepBody>
  );
}
