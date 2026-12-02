import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { glyphOrUnknown } from '../glyphs';
import { usePrefersReducedMotion } from '../hooks';
import { finalFrame, revealFrames, type RevealFrame } from '../reveal-anim';
import {
  arriveScroll,
  consumeFreshReveal,
  shouldFocusCard,
  shouldScrollToCard,
} from '../reveal-arrive';
import { Sprite } from '../sprites/Sprite';
import { Tag } from './Tag';

/** The frame to show now: it walks through the reveal's timeline, or sits at the end when motion is off. */
function useRevealFrame(essence: number, reducedMotion: boolean): RevealFrame {
  const [frame, setFrame] = useState<RevealFrame>(() =>
    reducedMotion ? finalFrame(essence) : (revealFrames(essence)[0] as RevealFrame),
  );
  useEffect(() => {
    if (reducedMotion) {
      setFrame(finalFrame(essence));
      return undefined;
    }
    const timers = revealFrames(essence).map((next) =>
      setTimeout(() => {
        setFrame(next);
      }, next.at),
    );
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [essence, reducedMotion]);
  return frame;
}

/**
 * The timeline of a reveal: the frame to show now (the orb, the Essence count) and whether the
 * sequence is `done`, which is when the parts held back by `RevealLater` show. A player who prefers
 * reduced motion gets the end state at once.
 */
export function useRevealSequence(essence: number): { frame: RevealFrame; done: boolean } {
  const reduced = usePrefersReducedMotion();
  const frame = useRevealFrame(essence, reduced);
  return { frame, done: frame.phase === 'done' };
}

/**
 * The orb that shakes and opens (the finale's loot reveal and a claimed job both use it). The frame
 * comes from `useRevealSequence`; it is decoration, so it is hidden from screen readers.
 */
export function RevealStage({
  frame,
  opened,
}: {
  frame: RevealFrame;
  /** What the opened orb shows instead of the gem (a claimed job shows its item). */
  opened?: ComponentChildren;
}) {
  const shaking = frame.phase === 'shake';
  return (
    <div class={`reveal-stage phase-${frame.phase}`} aria-hidden="true">
      {!shaking && opened !== undefined ? (
        <span class="reveal-prop">{opened}</span>
      ) : (
        <Sprite sprite={glyphOrUnknown(shaking ? 'orb' : 'gem')} scale={8} class="reveal-prop" />
      )}
    </div>
  );
}

/**
 * Content that fades in once the reveal sequence is `done` (the real text is in the page from the
 * start; only its look is delayed, and not at all with reduced motion).
 */
export function RevealLater({
  done,
  class: extra,
  children,
}: {
  done: boolean;
  /** Where it is used (extra layout for one place). */
  class?: string;
  children: ComponentChildren;
}) {
  const classes = ['reveal-later', extra, done ? 'done' : ''].filter(Boolean).join(' ');
  return <div class={classes}>{children}</div>;
}

/** "Cleared" or "Not cleared" as a badge. */
export function OutcomeBadge({ cleared }: { cleared: boolean }) {
  return (
    <Tag kind="badge" tone={cleared ? 'good' : 'bad'}>
      {cleared ? 'Cleared' : 'Not cleared'}
    </Tag>
  );
}

/**
 * When the card mounts: on the next frame, bring it to the top of the screen (a card that came from a
 * claim always; any other only if its top is out of view, so coming back to a tab with the reveal open
 * does not move the page), then give it focus when the button that was pressed is gone.
 */
function useArrive(ref: { current: HTMLElement | null }, enabled: boolean): void {
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    const card = ref.current;
    if (!enabled || card === null) return undefined;
    const fresh = consumeFreshReveal();
    const frame = requestAnimationFrame(() => {
      if (shouldScrollToCard(card.getBoundingClientRect().top, window.innerHeight, fresh)) {
        card.scrollIntoView(arriveScroll(reduced));
      }
      if (shouldFocusCard(document.activeElement, document.body)) {
        card.focus({ preventScroll: true });
      }
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
}

/** The buttons a dialog card holds that can take the focus (its Tab stops). */
const stops = (card: HTMLElement): HTMLElement[] =>
  [...card.querySelectorAll<HTMLElement>('[type="button"]')].filter(
    (el) => !(el as HTMLButtonElement).disabled,
  );

/**
 * A reveal that is a modal dialog: on mount the focus moves into the card (to its gold button, else the card), the siblings of the
 * card's wrapper are made `inert` (so the scene behind cannot be tabbed into or clicked by keyboard), and on close the focus goes back
 * to where it was. Tab stays inside the card, and Escape, only while the focus is inside it, calls `onEscape`.
 */
function useDialog(
  ref: { current: HTMLElement | null },
  enabled: boolean,
  onEscape: (() => void) | undefined,
): { onKeyDown: (e: KeyboardEvent) => void } {
  useEffect(() => {
    const card = ref.current;
    if (!enabled || card === null) return undefined;
    const before = document.activeElement as HTMLElement | null;
    const wrapper = card.parentElement;
    const behind = [...(wrapper?.parentElement?.children ?? [])].filter(
      (el) => el !== wrapper && !el.hasAttribute('inert'),
    );
    for (const el of behind) el.setAttribute('inert', '');
    (stops(card).find((el) => el.classList.contains('primary')) ?? card).focus({
      preventScroll: true,
    });
    return () => {
      for (const el of behind) el.removeAttribute('inert');
      if (before !== null && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [enabled]);
  return {
    onKeyDown: (e) => {
      const card = ref.current;
      if (card === null) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onEscape?.();
      } else if (e.key === 'Tab') {
        const items = stops(card);
        const first = items[0];
        const last = items[items.length - 1];
        if (first === undefined || last === undefined) return;
        const here = document.activeElement;
        if (e.shiftKey && (here === first || here === card)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && here === last) {
          e.preventDefault();
          first.focus();
        }
      }
    },
  };
}

/**
 * The card every reveal sits in: a heading (with an optional badge after it), the content, and a
 * footer that is a "Got it" button unless the screen brings its own buttons. `pix` makes it a pixel panel
 * (`.pix-panel`: the pixel font is set once on the card and everything inside inherits it, as on the item
 * and Workshop panels); long reading text inside opts out with `.prose`.
 */
export function RevealShell({
  id,
  title,
  badge,
  class: extra,
  pix = false,
  status = false,
  arrive = false,
  busy = false,
  dialog = false,
  onEscape,
  onDismiss,
  footer,
  hero,
  children,
}: {
  /** The heading's id; the card is named by it. */
  id: string;
  /** A picture above the heading (the trip result's place banner). Decoration. */
  hero?: ComponentChildren;
  title: ComponentChildren;
  badge?: ComponentChildren;
  /** Where it is used (extra look for one place). */
  class?: string;
  /** True for a pixel panel: the pixel font on the whole card, `.prose` on its reading text. */
  pix?: boolean;
  /** True when the card is announced as a status as it appears. */
  status?: boolean;
  /** True when the card appears after the player's own action (a claim): the page brings it into view and focuses it. */
  arrive?: boolean;
  busy?: boolean;
  /**
   * True for a modal dialog (`role="dialog"`, `aria-modal`, named by the heading): the focus moves in and goes back on close, Tab stays
   * inside, the card's siblings are inert while it is open. Instead of `status` and `arrive`.
   */
  dialog?: boolean;
  /** With `dialog`: Escape pressed while the focus is inside the card. Never fired by a key pressed elsewhere. */
  onEscape?: () => void;
  /** The "Got it" button's action (leave out when `footer` is given). */
  onDismiss?: () => void;
  footer?: ComponentChildren;
  children: ComponentChildren;
}) {
  const card = useRef<HTMLElement>(null);
  useArrive(card, arrive && !dialog);
  const keys = useDialog(card, dialog, onEscape);
  return (
    <section
      ref={card}
      class={['reveal-card', pix ? 'pix-panel' : '', extra].filter(Boolean).join(' ')}
      {...(dialog
        ? { role: 'dialog', 'aria-modal': true, tabIndex: -1, onKeyDown: keys.onKeyDown }
        : status
          ? { role: 'status' }
          : {})}
      {...(arrive && !dialog ? { tabIndex: -1 } : {})}
      aria-labelledby={id}
    >
      {hero}
      <h3 id={id}>
        {title}
        {badge !== undefined && <> {badge}</>}
      </h3>
      {children}
      {footer ?? (
        <p>
          <button type="button" class="primary" disabled={busy} onClick={onDismiss}>
            Got it
          </button>
        </p>
      )}
    </section>
  );
}
