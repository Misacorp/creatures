/** The drawers' state (`usePlaceDrawers`): what each place kept by hand. */
import { afterEach, describe, expect, it } from 'vitest';
import { createPage, type Page } from '../test-dom';
import { usePlaceDrawers, type DrawerStart, type PlaceDrawers } from './use-place-drawers';

interface R {
  kind: 'seat' | 'helper';
  from: null;
}
interface L {
  kind: 'board';
  from: null;
}

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function probe(start?: DrawerStart<R, L> | (() => DrawerStart<R, L>)): {
  now: () => PlaceDrawers<R, L>;
  page: Page;
} {
  let latest: PlaceDrawers<R, L> | null = null;
  const Probe = () => {
    latest = usePlaceDrawers<R, L>(start);
    return <p>probe</p>;
  };
  const p = createPage();
  page = p;
  p.draw(<Probe />);
  return {
    page: p,
    now: () => {
      if (latest === null) throw new Error('not drawn');
      return latest;
    },
  };
}

describe('usePlaceDrawers', () => {
  it('starts closed, or as asked (an object or a function)', () => {
    expect(probe().now()).toMatchObject({ right: null, left: null });
    page?.unmount();
    const board: L = { kind: 'board', from: null };
    expect(probe({ left: board }).now()).toMatchObject({ right: null, left: board });
    page?.unmount();
    const seat: R = { kind: 'seat', from: null };
    expect(probe(() => ({ right: seat })).now()).toMatchObject({ right: seat, left: null });
  });

  it('opens and closes each side on its own', () => {
    const { now, page: p } = probe();
    p.update(() => {
      now().openRight({ kind: 'helper', from: null });
    });
    p.update(() => {
      now().openLeft({ kind: 'board', from: null });
    });
    expect(now().right?.kind).toBe('helper');
    expect(now().left?.kind).toBe('board');
    p.update(() => {
      now().closeLeft();
    });
    expect(now().left).toBeNull();
    expect(now().right?.kind).toBe('helper');
    p.update(() => {
      now().closeRight();
    });
    expect(now().right).toBeNull();
  });

  it('closeTop closes the right drawer first, then the left, then nothing', () => {
    const { now, page: p } = probe({
      right: { kind: 'seat', from: null },
      left: { kind: 'board', from: null },
    });
    p.update(() => {
      now().closeTop();
    });
    expect(now().right).toBeNull();
    expect(now().left).not.toBeNull();
    p.update(() => {
      now().closeTop();
    });
    expect(now().left).toBeNull();
    p.update(() => {
      now().closeTop();
    });
    expect(now()).toMatchObject({ right: null, left: null });
  });

  it('setRight and setLeft set or clear a side directly', () => {
    const { now, page: p } = probe();
    p.update(() => {
      now().setRight({ kind: 'seat', from: null });
      now().setLeft({ kind: 'board', from: null });
    });
    expect(now().right?.kind).toBe('seat');
    p.update(() => {
      now().setRight(null);
    });
    expect(now().right).toBeNull();
    expect(now().left?.kind).toBe('board');
  });
});
