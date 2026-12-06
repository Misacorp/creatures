/** The tray's own marks for a screen's board: `board` (a check), `out` (a skull, dimmed) and `away` (a silhouette with a pack). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byClass, createPage, type Page } from '../test-dom';
import { HOME_NOW, homeInput } from '../workbench/home-sample';
import { TrayCreature, type TrayMark } from './Tray';

let page: Page | null = null;
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
});
afterEach(() => {
  page?.unmount();
  vi.unstubAllGlobals();
  page = null;
});

const base = homeInput('busy', true).creatures[0];

function drawWith(mark: TrayMark | undefined, picked?: boolean): Page {
  if (base === undefined) throw new Error('no creature');
  const p = createPage();
  page = p;
  p.draw(
    <TrayCreature
      creature={base}
      input={{ trips: [], jobs: [], now: HOME_NOW }}
      index={0}
      onPick={() => undefined}
      mark={mark}
      {...(picked === undefined ? {} : { picked })}
    />,
  );
  return p;
}

describe('the tray marks of a screen', () => {
  it('board and out draw their own picture, and take the class of their state', () => {
    for (const state of ['board', 'out'] as const) {
      const p = drawWith({ state, label: 'Thing.' });
      expect(byClass(p.root, `vy-mon-${state}`)).toHaveLength(1);
      expect(byClass(p.root, 'vy-mark-say')).toHaveLength(1);
      p.unmount();
    }
  });

  it('away draws the silhouette with its pack and no mark on the head', () => {
    const p = drawWith({ state: 'away', label: 'Away.' });
    expect(byClass(p.root, 'vy-mon-pack')).toHaveLength(1);
    expect(byClass(p.root, 'vy-mark-say')).toHaveLength(0);
  });

  it('a mark of its own picture, or a null one, is drawn as it was', () => {
    const own = drawWith({ state: 'entered', label: 'In.', mark: <b class="tick">v</b> });
    expect(byClass(own.root, 'tick')).toHaveLength(1);
    own.unmount();
    const none = drawWith({ state: 'free', label: 'Free.', mark: null });
    expect(byClass(none.root, 'vy-mark-say')).toHaveLength(0);
    expect(byClass(none.root, 'vy-mon-pack')).toHaveLength(0);
  });

  it('no mark at all: the valley’s own, as before', () => {
    const p = drawWith(undefined);
    expect(byClass(p.root, 'vy-mon-board')).toHaveLength(0);
    expect(byClass(p.root, 'vy-mon-out')).toHaveLength(0);
  });

  it('picked is the ring class and aria-pressed, only when it is given', () => {
    const on = drawWith(undefined, true);
    const [btn] = byClass(on.root, 'vy-mon');
    expect(btn?.getAttribute('class')).toContain('vy-mon-picked');
    expect(btn?.getAttribute('aria-pressed')).toBe('true');
    on.unmount();
    const off = drawWith(undefined, false);
    const [other] = byClass(off.root, 'vy-mon');
    expect(other?.getAttribute('class')).not.toContain('vy-mon-picked');
    expect(other?.getAttribute('aria-pressed')).toBe('false');
    off.unmount();
    const none = drawWith(undefined);
    expect(byClass(none.root, 'vy-mon')[0]?.hasAttribute('aria-pressed')).toBe(false);
  });
});
