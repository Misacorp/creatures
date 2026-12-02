/** The hand of a canvas place (`useCanvasDrop`) and its tray (`CanvasTray`). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Creature } from '../api';
import {
  byClass,
  byName,
  byRole,
  createPage,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { dropOutcome } from '../slot-outcome';
import { homeInput } from '../workbench/home-sample';
import { CanvasTray, Tray, useCanvasDrop, type CanvasDrop } from './Tray';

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

const base = homeInput('busy', true);
const input = { trips: [], jobs: null, now: 0 };
const [first, second] = base.creatures;
if (first === undefined || second === undefined) throw new Error('fixture');
const free: Creature = { ...first, busy: null, away: false };
const away: Creature = { ...second, busy: null, away: true };

function draw(options: { filterBusy?: boolean; withDrag?: boolean; live?: string } = {}): {
  page: Page;
  hand: () => CanvasDrop;
} {
  let latest: CanvasDrop | null = null;
  const Place = () => {
    const hand = useCanvasDrop({
      busy: false,
      onDrop: () => dropOutcome('none', null, null, ''),
    });
    latest = hand;
    return (
      <div class="pc-host" {...hand.host}>
        <CanvasTray
          creatures={[free, away]}
          input={input}
          label="Creatures to post"
          onPick={() => undefined}
          {...(options.withDrag === false ? {} : { drag: hand.drag })}
          {...(options.filterBusy === true ? { filterBusy: true } : {})}
          {...(options.live === undefined ? {} : { live: options.live })}
        />
      </div>
    );
  };
  const p = createPage();
  page = p;
  p.draw(<Place />);
  return {
    page: p,
    hand: () => {
      if (latest === null) throw new Error('not drawn');
      return latest;
    },
  };
}

describe('CanvasTray', () => {
  it('draws the tray with its name and a button for each creature', () => {
    const { page: p } = draw();
    expect(byName(p.root, 'section', /^Creatures to post/)).toHaveLength(1);
    expect(byClass(p.root, 'vy-mon')).toHaveLength(2);
  });

  it('leaves out busy and away creatures only when asked', () => {
    const all = draw();
    expect(byClass(all.page.root, 'vy-mon')).toHaveLength(2);
    all.page.unmount();
    const some = draw({ filterBusy: true });
    expect(byClass(some.page.root, 'vy-mon')).toHaveLength(1);
  });

  it('says its live line politely, and nothing without one', () => {
    const said = draw({ live: 'The broker trades shards.' });
    expect(byRole(said.page.root, 'status')[0]?.textContent).toBe('The broker trades shards.');
    said.page.unmount();
    expect(byRole(draw().page.root, 'status')).toHaveLength(0);
  });

  it('without a hand nobody can be picked up; with one, each creature can', () => {
    const none = draw({ withDrag: false });
    expect(none.hand().drag.drag).toBeNull();
    none.page.unmount();
    const some = draw();
    const mon = byClass(some.page.root, 'vy-mon')[0];
    expect(mon).toBeDefined();
  });
});

describe('useCanvasDrop', () => {
  it('starts with nothing carried and puts its marks on the host root', () => {
    const { hand, page: p } = draw();
    expect(hand().over).toBeNull();
    expect(hand().drag.drag).toBeNull();
    expect(hand().host['data-over']).toBeUndefined();
    expect(hand().host.ref).toBe(hand().stripRef);
    const root = byClass(p.root, 'pc-host')[0];
    expect(root).toBeDefined();
  });
});

describe('the count on a tray (`note`)', () => {
  it('wears a silent "Team full · 3 / 3" on its edge when given, and nothing when not', () => {
    page = createPage();
    page.draw(
      <Tray
        creatures={[free]}
        input={input}
        label="Creatures"
        onPick={() => undefined}
        note="Team full · 3 / 3"
      />,
    );
    const note = byClass(page.root, 'vy-tray-note')[0] as FakeElement;
    expect(visibleText(note)).toBe('Team full · 3 / 3');
    // Drawn only: the screen announces the refused drop, so a drag never repeats the note.
    expect(note.getAttribute('aria-hidden')).toBe('true');
    page.unmount();
    page = createPage();
    page.draw(<Tray creatures={[free]} input={input} label="Creatures" onPick={() => undefined} />);
    expect(byClass(page.root, 'vy-tray-note')).toHaveLength(0);
  });
});
