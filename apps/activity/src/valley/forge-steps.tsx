/**
 * The Forge's steps that used to be sheets over a drawer (Misa, 2026-11-14: "no sheet over a drawer"): an item's card (opened from the
 * bag, with the dismantle flow after it) and the fire's numbers (opened from the project board). Each is a step of the panel that holds
 * it, with Back. On a wide window it opens in the other drawer, the list staying on the left (Misa's pick, 2026-11-15); on a phone it
 * takes the place of the list (a phone shows one page).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { ValleyVisit } from '../api';
import { useWide } from '../ui/wide-layout';
import { FireNumbers } from './CommonsFire';
import { CARD_BESIDE, CARD_IN_PLACE, StepHold, type CardChrome } from './PanelStep';
import type { CanvasPanel } from './PlaceCanvas';

/** The item card, or the dismantle flow, as the bag's owner (the Workshop) builds it: the step's content and how it goes back. */
export interface ForgeCard {
  /** The panel's heading when the card is in the right drawer (the item's name). */
  title: string;
  /**
   * The step (a `StepBody`, with its own Back), drawn with the chrome the caller asks for. A card that has no header or pager of its own
   * (the dismantle flow) ignores `chrome`.
   */
  node: (chrome: CardChrome) => ComponentChildren;
  /** Back to the bag (from the card), or to the card (from the flow); also the right drawer's X and Escape. */
  onClose: () => void;
  /** Ends the card and the flow whole (its drawer went, or an anvil took the right drawer). */
  dismiss: () => void;
}

/** Kept here for the callers that import the chrome from the Forge's steps; it lives in `PanelStep`. */
export { CARD_BESIDE, CARD_IN_PLACE, type CardChrome };

export type StepList = 'bag' | 'board';

export interface ForgeSteps {
  /** A left panel's list with its step in place of it (or the list alone); `closeOnly` says the body has its own Back. */
  hold: (
    kind: StepList,
    list: ComponentChildren,
  ) => { children: ComponentChildren; closeOnly: boolean };
  /** The right drawer's panel when a step opens beside the list (wide window), else null. */
  side: CanvasPanel | null;
  openFire: () => void;
}

export function useForgeSteps({
  card,
  left,
  anvilOpen,
  visit,
  startFire,
}: {
  card: ForgeCard | null | undefined;
  /** Which left panel is open. */
  left: string | null;
  /** An anvil's, buy or order panel holds the right drawer. */
  anvilOpen: boolean;
  visit: ValleyVisit;
  startFire: boolean;
}): ForgeSteps {
  const wide = useWide();
  // Misa's pick (2026-11-15): on a wide window the step opens in the OTHER drawer, the list staying put; a phone shows one page.
  const beside = wide;
  const [fire, setFire] = useState(startFire);
  const cardOn = card !== null && card !== undefined && left === 'bag';
  const fireOn = fire && left === 'board';

  // A step belongs to its list: the list's drawer closing, or the right drawer being taken by an anvil, ends it.
  useEffect(() => {
    if (card !== null && card !== undefined && (left !== 'bag' || (beside && anvilOpen)))
      card.dismiss();
  }, [left, beside, anvilOpen, card !== null && card !== undefined]);
  useEffect(() => {
    if (fire && (left !== 'board' || (beside && anvilOpen))) setFire(false);
  }, [left, beside, anvilOpen, fire]);

  const closeFire = (): void => {
    setFire(false);
  };
  const fireNode = (
    <FireNumbers visit={visit} backLabel="to the project board" onBack={closeFire} />
  );

  let side: CanvasPanel | null = null;
  if (beside && !anvilOpen) {
    if (cardOn) {
      side = {
        title: card.title,
        closeOnly: true,
        onClose: card.onClose,
        children: card.node(CARD_BESIDE),
      };
    } else if (fireOn) {
      side = { title: 'The fire', closeOnly: true, onClose: closeFire, children: fireNode };
    }
  }

  return {
    hold: (kind, list) => {
      const step = beside
        ? null
        : kind === 'bag'
          ? cardOn
            ? card.node(CARD_IN_PLACE)
            : null
          : fireOn
            ? fireNode
            : null;
      return {
        children: <StepHold list={list} step={step} />,
        closeOnly: step !== null,
      };
    },
    side,
    openFire: () => {
      setFire(true);
    },
  };
}
