/**
 * The two drawers of a place canvas (`PlaceCanvas`: `right` is the one thing that was clicked, `left` the place's collections): the
 * state every place kept by hand. `R` and `L` are the place's own kinds of what is open; each carries the opener it came from.
 * `closeTop` is what the HUD's back does first: the right drawer, else the left one.
 */
import { useState } from 'preact/hooks';

/** What each drawer starts as (a function works too: it is called once). */
export interface DrawerStart<R, L> {
  right?: R | null;
  left?: L | null;
}

export interface PlaceDrawers<R, L> {
  right: R | null;
  left: L | null;
  openRight: (next: R) => void;
  openLeft: (next: L) => void;
  closeRight: () => void;
  closeLeft: () => void;
  /** Closes the right drawer, else the left one; nothing open: nothing happens. */
  closeTop: () => void;
  setRight: (next: R | null) => void;
  setLeft: (next: L | null) => void;
}

export function usePlaceDrawers<R, L>(
  start?: DrawerStart<R, L> | (() => DrawerStart<R, L>),
): PlaceDrawers<R, L> {
  const [first] = useState(() => (typeof start === 'function' ? start() : (start ?? {})));
  const [right, setRight] = useState<R | null>(first.right ?? null);
  const [left, setLeft] = useState<L | null>(first.left ?? null);
  return {
    right,
    left,
    openRight: (next) => {
      setRight(next);
    },
    openLeft: (next) => {
      setLeft(next);
    },
    closeRight: () => {
      setRight(null);
    },
    closeLeft: () => {
      setLeft(null);
    },
    closeTop: () => {
      if (right !== null) setRight(null);
      else if (left !== null) setLeft(null);
    },
    setRight,
    setLeft,
  };
}
