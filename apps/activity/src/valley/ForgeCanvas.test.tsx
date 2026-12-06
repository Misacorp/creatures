/**
 * The Forge as a canvas (`ForgeCanvas`, the rule "A place is a canvas"): what is in the scene and what a click on each thing opens.
 * Drawn in the fake DOM; a phone has no `matchMedia` here, so a panel is its own page (the shell's other half is in `PlaceCanvas.test`).
 */
import { creatureName } from '../game';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderRequest } from '../api';
import { SAMPLE_GEAR } from '../creature-card-sample';
import { blueprintViews } from '../gear-view';
import { PopoverHost } from '../PopoverHost';
import {
  badgesIn,
  byClass,
  byName,
  byRole,
  createPage,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { homeInput } from '../workbench/home-sample';
import type { CratePiece } from '../api';
import type { GearItem } from '../gear-types';
import type { CrateOpened } from './crate-view';
import { homeKey } from './forge-home';
import type { ForgeActions } from './ForgeAnvils';
import { ForgeCanvas } from './ForgeCanvas';
import { fullFloor, sampleAnvil, sampleOrder, shardWait, withAnvils } from './forge-sample';
import { withCommons } from './commons-sample';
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
});
afterEach(() => {
  // The scene listens for Escape on the document and lets go of it on unmount; the fake DOM has none.
  vi.stubGlobal('document', {
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  page?.unmount();
  vi.unstubAllGlobals();
  page = null;
});

const base = homeInput('busy', true);
const free = base.creatures.map((c) => ({ ...c, busy: null, away: false }));
const [a, b] = free;
if (a === undefined || b === undefined) throw new Error('fixture');
const plain = sampleValley(free, []);
const BP = 'kelp-cap';

interface Calls {
  actions: string[];
  orders: OrderRequest[];
  market: (string | null)[];
  posts: { seatId: string; creatureId: string | null }[];
  /** What opening the sealed crate answers (null: the server did not open it). */
  crate?: CrateOpened | null;
  /** The bag's items and the viewer, for the pieces home since the last look (VW07). */
  home?: { items: readonly GearItem[] | null; viewerId: string; loadedAt?: number };
  reloads?: number;
}

function draw(
  visit: ReturnType<typeof withAnvils>,
  acorns = 500,
  calls: Calls = { actions: [], orders: [], market: [], posts: [] },
  into?: Page,
): Page {
  const ok = (name: string) => () => {
    calls.actions.push(name);
    return Promise.resolve(true);
  };
  const actions: ForgeActions = {
    post: (body) => {
      calls.posts.push(body);
      return Promise.resolve(true);
    },
    buyAnvil: ok('buyAnvil'),
    openCrate: () => {
      calls.actions.push('openCrate');
      return Promise.resolve(calls.crate ?? null);
    },
    buyKit: ok('buyKit'),
    setKit: ok('setKit'),
    order: (request) => {
      calls.orders.push(request);
      return Promise.resolve(true);
    },
  };
  const p = into ?? createPage();
  page = p;
  p.draw(
    <PopoverHost onOpenHowTo={() => undefined}>
      <ForgeCanvas
        visit={visit}
        creatures={free}
        trayInput={{ trips: [], jobs: null, now: 0, ...trayStates(visit) }}
        acorns={acorns}
        busy={false}
        error={null}
        actions={actions}
        onOpenPaddock={() => undefined}
        onOpenMarket={(to) => calls.market.push(to)}
        blueprints={blueprintViews(SAMPLE_GEAR.blueprints, SAMPLE_GEAR.skills)}
        bag={<p>The bag's gear</p>}
        plans={(onOrder) => (
          <button
            type="button"
            onClick={(event) => {
              onOrder(BP, event.currentTarget);
            }}
          >
            Order a kelp cap
          </button>
        )}
        bagFull={false}
        bagAttention={false}
        homeItems={calls.home?.items}
        viewerId={calls.home?.viewerId}
        homeLoadedAt={calls.home?.loadedAt}
        reloadBag={() => {
          calls.reloads = (calls.reloads ?? 0) + 1;
        }}
        onLeave={() => {
          calls.actions.push('leave');
        }}
      />
    </PopoverHost>,
  );
  return p;
}

/** The scene's buttons (the targets): each one a real button with a name. */
const targets = (p: Page): FakeElement[] =>
  byClass(p.root, 'cv-target').filter((el) => el.localName === 'button');
const target = (p: Page, name: RegExp): FakeElement => {
  const found = targets(p).find((el) => name.test(el.getAttribute('aria-label') ?? ''));
  if (found === undefined) throw new Error(`no target ${String(name)}`);
  return found;
};

describe('the Forge canvas: it opens straight on the interior', () => {
  it('has the anvils, the furnace and the props from the first draw, and no outside building or notice board', () => {
    const p = draw(
      withCommons(withAnvils(plain, [sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)])])),
    );
    const names = targets(p).map((el) => el.getAttribute('aria-label') ?? '');
    expect(names.some((n) => /^Anvil 1/.test(n))).toBe(true);
    expect(names.some((n) => /^The furnace/.test(n))).toBe(true);
    expect(names.some((n) => /^The forge\. Go inside/.test(n))).toBe(false);
    expect(names.some((n) => /^The project board/.test(n))).toBe(false);
  });

  it("the door leaves for the valley (it is the place's way back), and closes nothing else", () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const p = draw(withAnvils(plain, [sampleAnvil('a1', a.id, [])]), 500, calls);
    p.click(target(p, /^The door\. Back to the valley/));
    expect(calls.actions).toEqual(['leave']);
  });

  it('the project board opens from the furnace (the notice board that stood outside is gone)', () => {
    const q = draw(withCommons(withAnvils(plain, [])));
    q.click(target(q, /^The furnace/));
    expect(visibleText(q.root)).toMatch(/Project board/);
  });

  it("puts the player's smiths in the room with other players' smiths at the back, tapped for their owner; ambient workers when there are none", () => {
    const none = withAnvils(plain, []);
    const lone = draw(none);
    // Nobody else's: two ambient workers, decoration (no button for them).
    expect(byClass(lone.root, 'fi-hammer').length + byClass(lone.root, 'fi-carry').length).toBe(2);
    expect(
      targets(lone).some((el) =>
        /'s .*at work|at the bench/.test(el.getAttribute('aria-label') ?? ''),
      ),
    ).toBe(false);
    lone.unmount();
    page = null;
    const crowd = {
      ...none,
      smiths: [
        {
          owner: 'Bea',
          creature: { id: 'x1', species: 'splashet', shiny: false, level: 4, name: 'Dot' },
          working: true,
        },
        {
          owner: 'Cy',
          creature: { id: 'x2', species: 'cindle', shiny: false, level: 2, name: null },
          working: false,
        },
      ],
    };
    const p = draw(crowd);
    // Others' smiths replace the ambient ones.
    expect(byClass(p.root, 'fi-carry')).toHaveLength(0);
    const bea = target(p, /^Bea's Dot, at work/);
    expect(bea.getAttribute('aria-expanded')).toBe('false');
    p.click(bea);
    const plate = byClass(p.root, 'nameplate-owner');
    expect(plate.map((el) => visibleText(el))).toEqual(['Bea']);
    p.click(target(p, /^Bea's Dot, at work/));
    expect(byClass(p.root, 'nameplate-owner')).toHaveLength(0);
    expect(target(p, /^Cy's .*at the bench/)).toBeDefined();
  });
});

describe('the Forge canvas: the scene', () => {
  it('has a button for each anvil, one dashed outline for the next, the forge and the three props, all named', () => {
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)])]);
    const p = draw(visit);
    const names = targets(p).map((el) => el.getAttribute('aria-label') ?? '');
    expect(names.every((n) => n !== '')).toBe(true);
    expect(names.filter((n) => /^Anvil \d/.test(n))).toHaveLength(1);
    expect(names.filter((n) => /^A new anvil/.test(n))).toHaveLength(1);
    expect(names.some((n) => /^The plans/.test(n))).toBe(true);
    expect(names.some((n) => /^The bag/.test(n))).toBe(true);
    expect(names.some((n) => /^The floor/.test(n))).toBe(true);
    // The outline is dashed and its price is icons, never words.
    const outline = target(p, /^A new anvil/);
    // The free spot is a marker on the ground (`SeatTarget` `marker`), no dashed box.
    expect(outline.getAttribute('class')).not.toMatch(/cv-slot/);
    expect(badgesIn(outline).length).toBeGreaterThan(0);
    expect(visibleText(outline)).not.toMatch(/Acorns|scrap/);
  });

  it('says what an anvil does in its name: the order in hand, tinkering, paused, a full floor, nobody posted', () => {
    const visit = withAnvils(plain, [
      sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)]),
      shardWait('a2', b.id, BP, 5),
      sampleAnvil('a3', null, []),
    ]);
    const p = draw({ ...visit, anvilPrices: { ...visit.anvilPrices, next: null } });
    expect(target(p, /^Anvil 1/).getAttribute('aria-label')).toMatch(/making Kelp Cap, 0 \/ 3/);
    expect(target(p, /^Anvil 2/).getAttribute('aria-label')).toMatch(/tinkering/);
    expect(target(p, /^Anvil 3/).getAttribute('aria-label')).toMatch(/nobody posted/);
    const full = draw(withAnvils(plain, [fullFloor('a1', a.id, BP)]));
    expect(target(full, /^Anvil 1/).getAttribute('aria-label')).toMatch(/floor full/);
  });

  it('draws no outline when the Forge has no more anvils, and nothing in the page scrolls away: no page-long list', () => {
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [])]);
    const p = draw({ ...visit, anvilPrices: { ...visit.anvilPrices, next: null } });
    expect(targets(p).some((el) => /^A new anvil/.test(el.getAttribute('aria-label') ?? ''))).toBe(
      false,
    );
    // Nothing of the old page's cards is drawn: the anvils are in the scene.
    expect(byClass(p.root, 'sp-seat')).toHaveLength(0);
    expect(byClass(p.root, 'sp-page')).toHaveLength(0);
  });

  it('keeps the shelf and the creature tray under the scene, in view', () => {
    const p = draw(withAnvils(plain, [sampleAnvil('a1', a.id, [])]));
    expect(byClass(p.root, 'fc-shelf')).toHaveLength(1);
    expect(byClass(p.root, 'vy-tray').length).toBeGreaterThan(0);
  });

  it('a tap on a tray creature opens its card in the right drawer, with the way on to the Paddock', () => {
    const p = draw(withAnvils(plain, [sampleAnvil('a1', a.id, [])]));
    const mon = byClass(p.root, 'vy-mon')[0];
    expect(mon).toBeDefined();
    if (mon === undefined) return;
    p.click(mon);
    expect(visibleText(p.root)).toMatch(/Open in the Paddock/);
  });
});

describe('the Forge canvas: the right drawer is for the one thing clicked', () => {
  it('an anvil opens its page: smith and kit, the orders, what it does, the floor', () => {
    const visit = withAnvils(plain, [
      sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3), sampleOrder('o2', BP, 1)]),
    ]);
    const p = draw(visit);
    p.click(target(p, /^Anvil 1/));
    const text = visibleText(p.root);
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    expect(text).toMatch(/Smith and orders/);
    expect(text).toMatch(/Kelp Cap/);
    expect(text).toMatch(/Floor 2 \/ 5/);
    expect(byName(p.root, 'button', /Add an order/).length).toBe(1);
    expect(byName(p.root, 'button', /Anvil 1: .*No kit|no kit/i).length).toBeGreaterThan(0);
  });

  it('the smith at an anvil stands under a plate with its level and its name', () => {
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)])]);
    const p = draw(visit);
    const anvil = target(p, /^Anvil 1/);
    const plate = byClass(anvil.parentNode ?? anvil, 'cv-plate')[0];
    const text = plate === undefined ? '' : visibleText(plate);
    expect(text).toContain(String(a.level));
    expect(text).toContain(creatureName(a));
  });

  it('an anvil nobody smiths at opens on who smiths; a tap on a creature posts it and goes back to the anvil', () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const visit = withAnvils(plain, [sampleAnvil('a1', null, [])]);
    const p = draw(visit, 500, calls);
    p.click(target(p, /^Anvil 1/));
    expect(visibleText(p.root)).toMatch(/Who smiths here\?/);
    const option = byClass(p.root, 'ro-option')[0] ?? byName(p.root, 'li', /Lv/)[0];
    const row = p.root;
    void row;
    const pick = byClass(p.root, 'ro-row')[1];
    if (option === undefined && pick === undefined) throw new Error('no creature row');
    p.click((pick ?? option) as FakeElement);
    expect(calls.posts).toHaveLength(1);
    expect(calls.posts[0]?.seatId).toBe('a1');
    expect(visibleText(p.root)).toMatch(/Smith and orders/);
  });

  it('before the Market is built, a smith waiting on a shard says the Market will trade for it and leads to the Market', () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const visit = withAnvils(plain, [shardWait('a1', a.id, BP, 5)]);
    const p = draw({ ...visit, market: { open: false, seat: null } }, 500, calls);
    p.click(target(p, /^Anvil 1/));
    const text = visibleText(p.root);
    expect(text).toMatch(/Tinkering/);
    // The wait is "Waiting for" and the Tide shard's icon, never the words "Tide shards".
    expect(text).toMatch(
      /Waiting for for 5 h\. The Market will trade for them once the valley builds it\./,
    );
    expect(text).not.toMatch(/Tide shards/);
    expect(badgesIn(byClass(p.root, 'fg-tinker')[0] as FakeElement)).toEqual([['Tide Shards', '']]);
    expect(byName(p.root, 'button', /Trade shards|Trade for|Trade at/).length).toBe(0);
    p.click(byName(p.root, 'button', /Go to the Market/)[0] as FakeElement);
    expect(calls.market).toEqual(['tide']);
  });

  it('once the Market is built, the wait line is plain and the button leads to its exchange', () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const visit = withAnvils(plain, [shardWait('a1', a.id, BP, 5)]);
    const p = draw({ ...visit, market: { open: true, seat: null } }, 500, calls);
    p.click(target(p, /^Anvil 1/));
    expect(visibleText(p.root)).toMatch(/Waiting for for 5 h/);
    expect(visibleText(p.root)).not.toMatch(/once the valley builds it/);
    expect(byName(p.root, 'button', /Go to the Market/).length).toBe(0);
    p.click(byName(p.root, 'button', /Trade at the Market/)[0] as FakeElement);
    expect(calls.market).toEqual(['tide']);
  });

  it('a smith that waits on something else has no Market button', () => {
    const p = draw(withAnvils(plain, [sampleAnvil('a1', a.id, [])]));
    p.click(target(p, /^Anvil 1/));
    expect(byName(p.root, 'button', /the Market/).length).toBe(0);
  });

  it('"Add an order" is the order wizard: what to make, then the order; its one gold button sends it and comes back to the anvil', () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [])]);
    const p = draw(visit, 500, calls);
    p.click(target(p, /^Anvil 1/));
    p.click(byName(p.root, 'button', /^Add an order/)[0] as FakeElement);
    expect(visibleText(p.root)).toMatch(/What to make/);
    const blueprints = byName(p.root, 'button', /Kelp Cap/)[0];
    if (blueprints === undefined) throw new Error('no blueprint row');
    p.click(blueprints);
    expect(visibleText(p.root)).toMatch(/The order/);
    p.click(byName(p.root, 'button', /^Add to the queue/)[0] as FakeElement);
    expect(calls.orders).toEqual([
      expect.objectContaining({ action: 'add', seatId: 'a1', blueprintId: BP, count: 1 }),
    ]);
  });

  it('an order row opens the same wizard to change it; an anvil with a full queue has no "Add an order"', () => {
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)])]);
    const p = draw(visit);
    p.click(target(p, /^Anvil 1/));
    p.click(byName(p.root, 'button', /^Kelp Cap, 0 \/ 3/)[0] as FakeElement);
    expect(visibleText(p.root)).toMatch(/Change the order/);
  });

  it('an anvil with a full queue has no "Add an order" and says so', () => {
    const orders = [1, 2, 3].map((n) => sampleOrder(`o${String(n)}`, BP, n));
    const full = draw(withAnvils(plain, [sampleAnvil('a1', a.id, orders)]));
    full.click(target(full, /^Anvil 1/));
    expect(
      byName(full.root, 'button', /^Add an order/)[0]?.getAttribute('disabled'),
    ).not.toBeNull();
    expect(visibleText(full.root)).toMatch(/queue is full/);
  });

  it('a plans table opens the blueprints; a blueprint’s Order opens the order wizard on that blueprint', () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const p = draw(withAnvils(plain, [sampleAnvil('a1', a.id, [])]), 500, calls);
    p.click(target(p, /^The plans/));
    p.click(byName(p.root, 'button', /Order a kelp cap/)[0] as FakeElement);
    // The right drawer (the page on a phone) is the order step, with the blueprint already picked.
    expect(visibleText(p.root)).toMatch(/The order/);
    p.click(byName(p.root, 'button', /^Add to the queue/)[0] as FakeElement);
    expect(calls.orders).toEqual([
      expect.objectContaining({ action: 'add', seatId: 'a1', blueprintId: BP }),
    ]);
  });

  it('buying an anvil is one clear button with both costs, off with the reason when something is short', () => {
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [])]);
    const p = draw(visit, 500);
    p.click(target(p, /^A new anvil/));
    const buy = byName(p.root, 'button', /Buy the anvil/)[0];
    expect(buy?.getAttribute('disabled')).not.toBeNull();
    // The price on the button and what the player has: icons and numbers, never the words.
    expect(badgesIn(buy as FakeElement)).toEqual([
      ['Bait', '123'],
      ['Scrap', '38'],
    ]);
    expect(badgesIn(byClass(p.root, 'alert')[0] as FakeElement).length).toBeGreaterThan(0);
    expect(visibleText(p.root)).not.toMatch(/Acorns|scrap/);
  });

  it('with the Acorns and scrap, the button buys', () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [] };
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [])]);
    const rich = {
      ...visit,
      forge: { ...visit.forge, shelf: { ...visit.forge.shelf, scrap: 80 } },
    };
    const p = draw(rich, 500, calls);
    p.click(target(p, /^A new anvil/));
    p.click(byName(p.root, 'button', /Buy the anvil/)[0] as FakeElement);
    expect(calls.actions).toEqual(['buyAnvil']);
  });
});

describe('the Forge canvas: the left drawer is for the collections', () => {
  it('the chest opens the bag, the crate the floors of every anvil (a tap leads to that anvil’s numbers), the plans the blueprints', () => {
    const visit = withAnvils(plain, [
      sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)]),
      sampleAnvil('a2', b.id, []),
    ]);
    const p = draw(visit);
    p.click(target(p, /^The bag/));
    expect(visibleText(p.root)).toMatch(/The bag's gear/);
    expect(byClass(p.root, 'pc-page')[0]?.getAttribute('data-side')).toBe('left');
  });

  it('the crate opens every anvil’s floor, and a tap leads to that anvil’s numbers', () => {
    const visit = withAnvils(plain, [
      sampleAnvil('a1', a.id, [sampleOrder('o1', BP, 3)]),
      sampleAnvil('a2', b.id, []),
    ]);
    const q = draw(visit);
    q.click(target(q, /^The floor/));
    const rows = byName(q.root, 'button', /Show the floor and what this anvil brings/);
    expect(rows).toHaveLength(2);
    q.click(rows[1] as FakeElement);
    // The floor row leads to the anvil's own page, on its floor step: the right drawer.
    expect(byClass(q.root, 'pc-page')[0]?.getAttribute('data-side')).toBe('right');
    expect(visibleText(q.root)).toMatch(/Floor and pace/);
  });
});

describe('the fire numbers are a step of the project board, never a sheet over it', () => {
  it('a tap on the fire shows its numbers in place of the board, and Back returns to it', () => {
    const q = draw(withCommons(withAnvils(plain, [])));
    q.click(target(q, /^The furnace/));
    q.click(byName(q.root, 'button', /^The fire\./)[0] as FakeElement);
    expect(byRole(q.root, 'dialog')).toHaveLength(0);
    expect(visibleText(q.root)).toMatch(/What warmed it last/);
    expect(byClass(q.root, 'ps-list')[0]?.getAttribute('hidden')).not.toBeNull();
    q.click(byName(q.root, 'button', /^‹ Back to the project board/)[0] as FakeElement);
    expect(byClass(q.root, 'ps-list')[0]?.getAttribute('hidden')).toBeNull();
    expect(byName(q.root, 'button', /^‹ Back to the project board/)).toHaveLength(0);
  });
});

describe('the Forge canvas: the sealed crate', () => {
  const sealed = (count: number, best: 'rare' | 'epic' | null) => {
    const visit = withAnvils(plain, [sampleAnvil('a1', a.id, [])]);
    return { ...visit, forge: { ...visit.forge, crate: { count, cap: 30, best } } };
  };
  const BASE_ITEM = SAMPLE_GEAR.items[0];
  if (BASE_ITEM === undefined) throw new Error('fixture');
  const piece = (id: string, rarity: 'rare' | 'epic', level: number): CratePiece => ({
    item: { ...BASE_ITEM, id, rarity, itemLevel: level },
    wornBy: null,
    madeBy: a.id,
  });
  const opened: CrateOpened = {
    pieces: [piece('p1', 'rare', 4), piece('p2', 'epic', 9)],
    sealed: 0,
    bagFull: false,
  };
  const later = () =>
    act(async () => {
      await new Promise((done) => setTimeout(done, 10));
    });

  it('draws nothing for an empty crate', () => {
    const p = draw(sealed(0, null));
    expect(targets(p).some((el) => /sealed crate/i.test(el.getAttribute('aria-label') ?? ''))).toBe(
      false,
    );
  });

  it('draws a button with the shared plate and a count bubble when it holds pieces, naming the best rarity but no piece', () => {
    const p = draw(sealed(2, 'epic'));
    const crate = target(p, /^The sealed crate/);
    expect(crate.getAttribute('aria-label')).toBe(
      'The sealed crate: 2 pieces, something epic inside. Open it',
    );
    expect(byClass(crate.parentNode ?? crate, 'cv-plate')[0]?.textContent).toMatch(/Sealed crate/);
    expect(byClass(p.root, 'vy-bubble').some((el) => el.textContent.includes('2'))).toBe(true);
  });

  it('a click opens it once; the pieces come out worst first and the summary ends it', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const calls: Calls = { actions: [], orders: [], market: [], posts: [], crate: opened };
    const p = draw(sealed(2, 'epic'), 500, calls);
    p.click(target(p, /^The sealed crate/));
    await later();
    expect(calls.actions.filter((x) => x === 'openCrate')).toHaveLength(1);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(1);
    expect(byClass(p.root, 'cr-count')[0]?.textContent.trim()).toBe('1 / 2');
    expect(byClass(p.root, 'cr-piece')[0]?.getAttribute('aria-label')).toMatch(/^Rare /);
    const next = (): FakeElement =>
      byName(p.root, 'button', /^(Next|Show everything)$/)[0] as FakeElement;
    p.click(next());
    expect(byClass(p.root, 'cr-piece')[0]?.getAttribute('aria-label')).toMatch(/^Epic /);
    p.click(next());
    expect(byClass(p.root, 'cr-summary')).toHaveLength(1);
    p.click(byName(p.root, 'button', 'Done')[0] as FakeElement);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(0);
  });

  it('while it opens the crate cannot be opened again (one call)', async () => {
    const calls: Calls = { actions: [], orders: [], market: [], posts: [], crate: opened };
    const p = draw(sealed(2, 'rare'), 500, calls);
    const crate = target(p, /^The sealed crate/);
    p.click(crate);
    p.click(crate);
    await later();
    expect(calls.actions.filter((x) => x === 'openCrate')).toHaveLength(1);
  });

  it('a server that does not open it leaves the crate where it is, with a line saying so', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const calls: Calls = { actions: [], orders: [], market: [], posts: [], crate: null };
    const p = draw(sealed(2, 'rare'), 500, calls);
    p.click(target(p, /^The sealed crate/));
    await later();
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(0);
    expect(visibleText(p.root)).toMatch(/The crate would not open/);
    expect(target(p, /^The sealed crate/).hasAttribute('disabled')).toBe(false);
  });
});

describe('the Forge canvas: the pieces home since the last look (VW07)', () => {
  const BASE = SAMPLE_GEAR.items[0];
  if (BASE === undefined) throw new Error('fixture');
  const made = (id: string, createdAt: number): GearItem => ({
    ...BASE,
    id,
    createdAt,
    source: 'craft',
    madeBy: null,
    equippedOn: null,
  });
  const store: Record<string, string> = {};
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
    });
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });
  const open = (items: GearItem[] | null): Page => {
    page?.unmount();
    page = null;
    const calls: Calls = {
      actions: [],
      orders: [],
      market: [],
      posts: [],
      home: { items, viewerId: 'u1' },
    };
    return draw(plain, 500, calls);
  };

  it('shows the reveal once for pieces that came home since the last look, and one gold button ends it', () => {
    store[homeKey('u1')] = JSON.stringify({ mark: 100 });
    const items = [made('a', 90), made('b', 150), made('c', 160)];
    const p = open(items);
    const reveal = byClass(p.root, 'cr-reveal');
    expect(reveal).toHaveLength(1);
    expect(reveal[0]?.getAttribute('aria-label')).toBe('The smiths’ pieces are home');
    expect(byClass(p.root, 'cr-count')[0]?.textContent.trim()).toBe('1 / 2');
    p.click(byName(p.root, 'button', 'Skip')[0] as FakeElement);
    expect(byClass(p.root, 'cr-title')[0]?.textContent).toBe('The smiths sent 2 pieces home');
    p.click(byName(p.root, 'button', 'Done')[0] as FakeElement);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(0);
    // Opening the Forge again with the same bag: nothing new, no reveal.
    expect(byClass(open(items).root, 'cr-reveal')).toHaveLength(0);
  });

  it('waits for a bag asked for after the Forge opened: a stale bag marks nothing, the fresh one reveals once and marks once', () => {
    store[homeKey('u1')] = JSON.stringify({ mark: 100 });
    const opened = Date.now();
    const stale = [made('a', 90)];
    const fresh = [made('a', 90), made('b', 150)];
    const calls: Calls = {
      actions: [],
      orders: [],
      market: [],
      posts: [],
      home: { items: stale, viewerId: 'u1', loadedAt: opened - 60_000 },
    };
    const p = draw(plain, 500, calls);
    // The Forge asked for the bag again, and drew nothing from the old one.
    expect(calls.reloads).toBe(1);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(0);
    expect(JSON.parse(store[homeKey('u1')] ?? '{}')).toEqual({ mark: 100 });
    // The fresh bag arrives with a newer piece: one reveal of one piece.
    calls.home = { items: fresh, viewerId: 'u1', loadedAt: Date.now() + 60_000 };
    draw(plain, 500, calls, p);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(1);
    expect(byClass(p.root, 'cr-count')[0]?.textContent.trim()).toBe('1 / 1');
    expect(JSON.parse(store[homeKey('u1')] ?? '{}')).toEqual({ mark: 150 });
    // A later bag with yet another piece does not replay it (the Forge is open: it is looked at).
    p.click(byName(p.root, 'button', /^(Next|Show everything)$/)[0] as FakeElement);
    p.click(byName(p.root, 'button', 'Done')[0] as FakeElement);
    calls.home = {
      items: [...fresh, made('c', 200)],
      viewerId: 'u1',
      loadedAt: Date.now() + 60_000,
    };
    draw(plain, 500, calls, p);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(0);
    expect(JSON.parse(store[homeKey('u1')] ?? '{}')).toEqual({ mark: 200 });
  });

  it('a crate opened before the first look: its pieces are not "home" again, and older pieces home still show after its reveal', async () => {
    store[homeKey('u1')] = JSON.stringify({ mark: 100 });
    const opened = Date.now();
    const base = withAnvils(plain, [sampleAnvil('a1', a.id, [])]);
    const visit = {
      ...base,
      forge: { ...base.forge, crate: { count: 1, cap: 30, best: 'rare' as const } },
    };
    const fromCrate = made('k', 300);
    const calls: Calls = {
      actions: [],
      orders: [],
      market: [],
      posts: [],
      crate: {
        pieces: [{ item: fromCrate, wornBy: null, madeBy: a.id }],
        sealed: 0,
        bagFull: false,
      },
      home: { items: [made('a', 90)], viewerId: 'u1', loadedAt: opened - 60_000 },
    };
    const p = draw(visit, 500, calls);
    p.click(target(p, /^The sealed crate/));
    // The fresh bag lands while the crate is still being opened: it already holds the crate's piece. Nothing is decided yet.
    calls.home = {
      items: [made('a', 90), made('b', 150), fromCrate],
      viewerId: 'u1',
      loadedAt: Date.now() + 60_000,
    };
    draw(visit, 500, calls, p);
    expect(JSON.parse(store[homeKey('u1')] ?? '{}')).toEqual({ mark: 100 });
    await act(async () => {
      await new Promise((done) => setTimeout(done, 10));
    });
    // The crate's reveal plays first; after it, the one piece that came home on its own.
    p.click(byName(p.root, 'button', 'Skip')[0] as FakeElement);
    p.click(byName(p.root, 'button', 'Done')[0] as FakeElement);
    const reveal = byClass(p.root, 'cr-reveal');
    expect(reveal).toHaveLength(1);
    expect(reveal[0]?.getAttribute('aria-label')).toBe('The smiths’ pieces are home');
    expect(byClass(p.root, 'cr-count')[0]?.textContent.trim()).toBe('1 / 1');
    expect(JSON.parse(store[homeKey('u1')] ?? '{}')).toEqual({ mark: 300 });
  });

  it('shows nothing on the first look, with no storage, or while the bag has not loaded', () => {
    expect(byClass(open([made('a', 150)]).root, 'cr-reveal')).toHaveLength(0);
    expect(JSON.parse(store[homeKey('u1')] ?? '{}')).toEqual({ mark: 150 });
    store[homeKey('u2')] = JSON.stringify({ mark: 1 });
    expect(byClass(open(null).root, 'cr-reveal')).toHaveLength(0);
    vi.stubGlobal('localStorage', undefined);
    store[homeKey('u1')] = JSON.stringify({ mark: 1 });
    const p = open([made('a', 150)]);
    expect(byClass(p.root, 'cr-reveal')).toHaveLength(0);
    // The Forge itself still opens.
    expect(targets(p).length).toBeGreaterThan(0);
  });
});
