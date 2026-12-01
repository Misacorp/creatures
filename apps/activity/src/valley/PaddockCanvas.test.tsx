/**
 * The Paddock as a canvas (`PaddockCanvas`, the rule "A place is a canvas"): what is in the yard and what a click on each thing opens.
 * Drawn in the fake DOM; a phone has no `matchMedia` here, so a panel is its own page (the shell's other half is in `PlaceCanvas.test`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creatureName } from '../game';
import { SAMPLE_GEAR, SAMPLE_STATE } from '../creature-card-sample';
import {
  byClass,
  byName,
  byRole,
  createPage,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { homeInput } from '../workbench/home-sample';
import type { CommonsActions } from './CommonsBoard';
import { buildingPlace, openPlace, sampleCommons, withCommons } from './commons-sample';
import { PaddockCanvas, type PaddockStart } from './PaddockCanvas';
import { PADDOCK_EVERYONE, YARD_DROP, paddockDrop } from './paddock-canvas';
import { sampleValley } from './signpost-sample';
import { trayStates } from './tray-state';

let page: Page | null = null;
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem: () => undefined },
  });
});
afterEach(() => {
  // The scene listens for Escape on the document and lets go of it on unmount; the fake DOM has none.
  vi.stubGlobal('document', {
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  page?.unmount();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, 'localStorage');
  page = null;
});

const free = homeInput('busy', true).creatures.map((c) => ({ ...c, busy: null, away: false }));
const [a] = free;
if (a === undefined) throw new Error('fixture');
const home = sampleValley(free, []);
const noop = (): void => undefined;

interface Calls {
  posts: [string, string | null][];
}

function draw(
  visit: typeof home,
  options: {
    withActions?: boolean;
    waiting?: number;
    calls?: Calls;
    start?: PaddockStart;
    onEvolve?: (species: string) => void;
    error?: string;
    creatures?: typeof free;
    row?: boolean;
  } = {},
): Page {
  const calls = options.calls ?? { posts: [] };
  const commons: CommonsActions = {
    give: () => Promise.resolve(true),
    post: (place, creatureId) => {
      calls.posts.push([place, creatureId]);
      return Promise.resolve(true);
    },
  };
  const p = createPage();
  page = p;
  p.draw(
    <PaddockCanvas
      visit={visit}
      acorns={100}
      {...(options.error === undefined ? {} : { error: options.error })}
      {...(options.row === true
        ? { trayInput: { trips: [], jobs: null, now: 0, ...trayStates(visit) } }
        : {})}
      {...(options.withActions === true ? { commons } : {})}
      {...(options.start === undefined ? {} : { start: options.start })}
      collection={{
        state: {
          ...SAMPLE_STATE,
          creatures: options.creatures ?? free,
          pending: SAMPLE_STATE.pending.slice(0, options.waiting ?? 0),
        },
        gear: SAMPLE_GEAR,
        busy: false,
        catchActions: { chooseMany: () => Promise.resolve(true) },
        onEquip: () => Promise.resolve(true),
        onRibbon: noop,
        onEvolve: (_c, species) => options.onEvolve?.(species ?? ''),
        onRename: noop,
        onNote: noop,
        onLounge: noop,
        onSlotTalent: noop,
      }}
    />,
  );
  return p;
}

const targets = (p: Page): FakeElement[] =>
  byClass(p.root, 'cv-target').filter((el) => el.localName === 'button');
const labels = (p: Page): string[] => targets(p).map((el) => el.getAttribute('aria-label') ?? '');
const target = (p: Page, name: RegExp): FakeElement => {
  const found = targets(p).find((el) => name.test(el.getAttribute('aria-label') ?? ''));
  if (found === undefined) throw new Error(`no target ${String(name)}`);
  return found;
};

describe('the Paddock canvas: the scene', () => {
  it('opens on the yard: a named tap for each creature at home and the Creatures button, no page under it', () => {
    const p = draw(home);
    const names = labels(p);
    expect(names.every((n) => n !== '')).toBe(true);
    const drawn = names.filter((n) => /at home in the Paddock/.test(n)).length;
    const more = names.find((n) => /show all your creatures/.test(n));
    expect(drawn).toBeGreaterThan(0);
    expect(more === undefined ? drawn : drawn + Number(/^\+(\d+) more/.exec(more)?.[1])).toBe(
      free.length,
    );
    expect(names.some((n) => /^Creatures:|show all your creatures/.test(n))).toBe(true);
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
    expect(byClass(p.root, 'pc-side')).toHaveLength(0);
  });

  it('every clickable thing has a plate, and each roaming creature can be picked up by a hand', () => {
    const p = draw(withCommons(home), { withActions: true, waiting: 1 });
    expect(byClass(p.root, 'cv-plate').length).toBe(targets(p).length);
    expect(byClass(p.root, 'nameplate-level').length).toBeGreaterThan(0);
    const roaming = labels(p).filter((n) => /at home in the Paddock/.test(n)).length;
    expect(byClass(p.root, 'vy-drag')).toHaveLength(roaming);
  });

  it('the gate is a tap only while newcomers wait, and stands them at it', () => {
    const none = draw(home);
    expect(labels(none).some((n) => /^The gate/.test(n))).toBe(false);
    none.unmount();
    page = null;
    const one = draw(home, { waiting: 1 });
    expect(labels(one).some((n) => /^The gate, 1 newcomer waits/.test(n))).toBe(true);
  });

  it('draws the builders’ corner only while the Paddock has a project being built, with the helper spot as the ground marker (no dashed box) while nobody helps', () => {
    const none = draw(home);
    expect(labels(none).some((n) => /^The helper spot/.test(n))).toBe(false);
    expect(labels(none).some((n) => /^The builders' table/.test(n))).toBe(false);
    none.unmount();
    page = null;
    const open = draw(withCommons(home), { withActions: true });
    expect(target(open, /^The helper spot/).getAttribute('class')).not.toMatch(/cv-slot/);
    expect(byClass(open.root, 'vy-spot-marker').length).toBeGreaterThan(0);
    expect(labels(open).some((n) => /^The builders' table/.test(n))).toBe(true);
    open.unmount();
    page = null;
    const helped = draw(withCommons(home, undefined, { place: 'paddock', creatureId: a.id }), {
      withActions: true,
    });
    expect(labels(helped).some((n) => /^The helper spot/.test(n))).toBe(false);
    expect(
      labels(helped).some((n) =>
        /helping build the Paddock at the builders' table\. Change/.test(n),
      ),
    ).toBe(true);
    // A helper is not in the meadow as well.
    expect(byClass(helped.root, 'fi-hammer')).toHaveLength(1);
    // The rest roam the open ground in front of the rails, as many as fit (the others are "+N more").
    const roaming = labels(helped).filter((n) => /at home in the Paddock/.test(n));
    expect(roaming.length).toBeGreaterThanOrEqual(2);
    expect(roaming.length).toBeLessThanOrEqual(free.length - 1);
    expect(roaming.some((n) => n.startsWith(`${creatureName(a)},`))).toBe(false);
  });

  it('keeps the corner while the project builds for its days, drops it at the top level', () => {
    const top = openPlace('paddock', 5, 900, 0.2, { cosmetic: 1 });
    const cases: [string, ReturnType<typeof sampleCommons>, boolean][] = [
      ['open', sampleCommons(), true],
      ['building', sampleCommons({ places: [buildingPlace('paddock', 2, 2, [])] }), true],
      ['top level', sampleCommons({ places: [{ ...top, level: top.max }] }), false],
    ];
    for (const [name, commons, corner] of cases) {
      const p = draw(withCommons(home, commons), { withActions: true });
      expect(
        labels(p).some((n) => /^The builders' table/.test(n)),
        name,
      ).toBe(corner);
      p.unmount();
      page = null;
    }
  });

  it('says so, quietly, when nobody is home', () => {
    const p = draw({
      ...home,
      creatures: home.creatures.map((c) => ({ ...c, state: 'scouting' as const })),
    });
    expect(labels(p).some((n) => /at home in the Paddock/.test(n))).toBe(false);
    expect(byRole(p.root, 'status')).toHaveLength(1);
  });
});

describe('the Paddock canvas: the creature row (variation A)', () => {
  it('shows the shared tray under the scene, one button for each free creature, and a tap opens that creature’s drawer', () => {
    const p = draw(home, { row: true });
    expect(byClass(p.root, 'pc-below')).toHaveLength(1);
    expect(byClass(p.root, 'vy-tray')).toHaveLength(1);
    const mons = byClass(p.root, 'vy-mon');
    expect(mons.length).toBe(free.length);
    p.click(mons[0] as FakeElement);
    expect(byClass(p.root, 'cs-summary')).toHaveLength(1);
  });

  it('says what a tap does here: the creature’s page, never "Opens the Paddock"', () => {
    const p = draw(home, { row: true });
    for (const mon of byClass(p.root, 'vy-mon')) {
      const label = mon.getAttribute('aria-label') ?? '';
      expect(label).toContain('Shows its card.');
      expect(label).not.toContain('Opens the Paddock');
    }
  });

  it('leaves the row out when the game gives it no creature states', () => {
    const p = draw(home);
    expect(byClass(p.root, 'vy-tray')).toHaveLength(0);
  });
});

describe('the Paddock canvas: the shared parts', () => {
  it('shows the place’s error in the flow under the scene, on the shared host root', () => {
    const p = draw(home, { error: 'The post did not go through.' });
    expect(byClass(p.root, 'pc-error')).toHaveLength(1);
    expect(byClass(p.root, 'pc-host')).toHaveLength(1);
    expect(byClass(p.root, 'pk-root')).toHaveLength(0);
  });

  it('the helper spot takes a dragged creature as the helper (data-seat communal:paddock)', () => {
    const p = draw(withCommons(home), { withActions: true });
    expect(target(p, /^The helper spot/).getAttribute('data-seat')).toBe('communal:paddock');
  });
});

describe('the Paddock canvas: what a drop means', () => {
  const communal = [{ place: 'market', creatureId: 'm1' }];
  it('a drop on the helper spot posts the creature as the helper, it never sends it home (U10)', () => {
    expect(paddockDrop('c1', 'communal:paddock', null, communal)).toEqual({ kind: 'help' });
    expect(paddockDrop('c1', 'communal:paddock', 'c1', communal)).toEqual({
      kind: 'none',
      cancelled: false,
    });
  });
  it('a drop in the yard brings a posted creature home, and does nothing for a free one', () => {
    expect(paddockDrop('m1', YARD_DROP, null, communal)).toEqual({ kind: 'home', place: 'market' });
    expect(paddockDrop('c1', YARD_DROP, null, communal)).toEqual({
      kind: 'none',
      cancelled: false,
    });
    expect(paddockDrop('c1', null, null, communal)).toEqual({ kind: 'none', cancelled: true });
  });
});

describe('the Paddock canvas: what a click opens', () => {
  it('a creature opens in the right drawer with where it is; Help build the Paddock posts it', () => {
    const calls: Calls = { posts: [] };
    const p = draw(withCommons(home), { withActions: true, calls });
    p.click(target(p, /at home in the Paddock/));
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    expect(visibleText(p.root)).toMatch(/At home in the Paddock/);
    expect(byClass(p.root, 'cs-summary')).toHaveLength(1);
    expect(byClass(p.root, 'cc-name')).toHaveLength(0);
    expect(byClass(p.root, 'xp-static')).toHaveLength(1);
    expect(byName(p.root, 'button', /^Open its page/)).toHaveLength(1);
    p.click(byName(p.root, 'button', /^Help build the Paddock/)[0] as FakeElement);
    const [[place, who] = []] = calls.posts;
    expect(place).toBe('paddock');
    expect(free.some((c) => c.id === who)).toBe(true);
  });

  it('with no project the creature is only shown: no help button', () => {
    const p = draw(home);
    p.click(target(p, /at home in the Paddock/));
    expect(byName(p.root, 'button', /^Help build the Paddock/)).toHaveLength(0);
    expect(byName(p.root, 'button', /^Open its page/)).toHaveLength(1);
  });

  it('"Open its page" is the creature’s own page, a step of the same panel with a Back to the creature', () => {
    const p = draw(home);
    p.click(target(p, /at home in the Paddock/));
    p.click(byName(p.root, 'button', /^Open its page/)[0] as FakeElement);
    expect(
      byClass(p.root, 'creature-page').length + byClass(p.root, 'cp-back').length,
    ).toBeGreaterThan(0);
    expect(byName(p.root, 'button', /^Open its page/)).toHaveLength(0);
    p.click(byClass(p.root, 'cp-back')[0] as FakeElement);
    expect(byName(p.root, 'button', /^Open its page/)).toHaveLength(1);
  });

  it('Evolve is a step of the same drawer (no sheet over it): its Back returns to the page, and evolving closes it', () => {
    const ready = free.map((c) => ({
      ...c,
      level: 15,
      evolution: { toSpecies: 'thornbuck', level: 15, essence: 20, available: true },
    }));
    const [first] = ready;
    if (first === undefined) throw new Error('fixture');
    const evolved: string[] = [];
    const p = draw(sampleValley(ready, []), {
      creatures: ready,
      onEvolve: (species) => evolved.push(species),
      start: { creature: first.id, page: true },
    });
    p.click(byName(p.root, 'button', /^Evolve/)[0] as FakeElement);
    // The step has its own Back and the one confirm; no drawer sheet is drawn.
    expect(byClass(p.root, 'evolve-forms')).toHaveLength(1);
    expect(byClass(p.root, 'evolve-drawer')).toHaveLength(0);
    expect(byClass(p.root, 'ps-step')).toHaveLength(1);
    p.click(
      byName(byClass(p.root, 'ps-step')[0] as FakeElement, 'button', /Back/)[0] as FakeElement,
    );
    expect(byClass(p.root, 'evolve-forms')).toHaveLength(0);
    expect(
      byClass(p.root, 'creature-page').length + byClass(p.root, 'cp-back').length,
    ).toBeGreaterThan(0);
    p.click(byName(p.root, 'button', /^Evolve/)[0] as FakeElement);
    p.click(
      byName(
        byClass(p.root, 'evolve-confirm')[0] as FakeElement,
        'button',
        /^Evolve/,
      )[0] as FakeElement,
    );
    expect(evolved).toEqual(['thornbuck']);
    expect(byClass(p.root, 'evolve-forms')).toHaveLength(0);
  });

  it('the gate opens the waiting catches, with one Confirm', () => {
    const p = draw(home, { waiting: 1 });
    p.click(target(p, /^The gate/));
    expect(visibleText(p.root)).toMatch(/Waiting catches/);
    expect(byName(p.root, 'button', /^Confirm/)).toHaveLength(1);
  });

  it('the Creatures button opens the left drawer: the list of everyone (A), or the Creatures page (B), and the gate’s catches are not repeated there', () => {
    const p = draw(home, { waiting: 1 });
    p.click(target(p, /^Creatures:|show all your creatures/));
    if (PADDOCK_EVERYONE === 'A') {
      expect(p.root.querySelectorAll('[role="option"]').length).toBe(home.creatures.length);
      expect(visibleText(p.root)).toMatch(/At home in the Paddock/);
    } else {
      expect(byClass(p.root, 'creature-cards').length).toBeGreaterThan(0);
    }
    expect(visibleText(p.root)).not.toMatch(/Waiting catches/);
  });

  it('a tap on someone in the list opens that creature’s card in the right drawer, as at the Bonfire (A)', () => {
    if (PADDOCK_EVERYONE !== 'A') return;
    const p = draw(home, {});
    p.click(target(p, /^Creatures:|show all your creatures/));
    const row = p.root.querySelector('[role="option"]');
    if (row === null) throw new Error('no row');
    p.click(row);
    expect(visibleText(p.root)).toMatch(/Open its page/);
  });

  it('the builders’ table opens the project board in the left drawer', () => {
    const p = draw(withCommons(home), { withActions: true });
    p.click(target(p, /^The builders' table/));
    expect(visibleText(p.root)).toMatch(/Project board/);
    expect(visibleText(p.root)).toMatch(/Give/);
  });

  it('the helper seat opens the picker (a list of creatures, a tap picks and posts)', () => {
    const p = draw(withCommons(home), { withActions: true });
    p.click(target(p, /^The helper spot/));
    expect(visibleText(p.root)).toMatch(/Who helps build the Paddock/);
    expect(byRole(p.root, 'option').length).toBeGreaterThan(0);
  });

  it('can start with a creature’s page open (the popover’s "View")', () => {
    const p = draw(home, { start: { creature: a.id, page: true } });
    expect(byName(p.root, 'button', /^Open its page/)).toHaveLength(0);
    expect(byClass(p.root, 'cp-back').length).toBeGreaterThan(0);
  });
});
