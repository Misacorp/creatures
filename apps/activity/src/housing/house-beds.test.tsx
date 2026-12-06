import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_STATE } from '../creature-card-sample';
import { byClass, byName, createPage, visibleText, type FakeElement, type Page } from '../test-dom';
import { SAMPLE_NOW, sampleCatalogue, sampleHouse, sampleList, sampleOwn } from './house-sample';

/**
 * The beds of a room as seats (`HousePlace`, `RoomFocus` `seats`): the creature tray under a room that has a bed, a tap on a creature picks
 * it, a tap on a bed puts it to bed there, a tap on a sleeper opens its drawer (the valley's seat card), and the requests are the old
 * ones (`setHousemate`). The network is a stand-in; the rest is the real component.
 */

const net = vi.hoisted(() => ({
  setHousemate: vi.fn(),
  /** Whether the sample house has its sleeper (Pip in the Loft's big bed). */
  sleeper: true,
  /** Blueprints known on top of the sample's (a look still to make, such as the Slate roof). */
  blueprints: [] as string[],
}));

vi.mock('./housing-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./housing-api')>()),
  fetchOwnHouse: () => {
    const house = sampleHouse();
    // The sleeper is one of the player's own creatures (the drawer sums it up from the roster).
    const own0 = SAMPLE_STATE.creatures[1];
    if (own0 !== undefined) {
      house.housemates = house.housemates.map((h) => ({
        ...h,
        creature: { ...h.creature, id: own0.id },
      }));
    }
    const own = sampleOwn('rich');
    return Promise.resolve({
      house: net.sleeper ? house : { ...house, housemates: [] },
      own: {
        ...own,
        items: { ...own.items, blueprints: [...own.items.blueprints, ...net.blueprints] },
      },
    });
  },
  fetchHouse: () => Promise.resolve({ house: sampleHouse() }),
  fetchHouses: () => Promise.resolve(sampleList()),
  fetchCatalogue: () => Promise.resolve(sampleCatalogue()),
  markSeen: () => Promise.resolve(),
  setHousemate: net.setHousemate,
}));

const { HousePlace } = await import('./HousePlace');

let page: Page | null = null;

beforeEach(() => {
  net.sleeper = true;
  net.blueprints = [];
  net.setHousemate.mockReset();
  net.setHousemate.mockResolvedValue({ housemates: [] });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  Reflect.set(globalThis, 'window', {
    innerHeight: 800,
    innerWidth: 390,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    scrollTo: () => undefined,
  });
});

afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, 'window');
});

async function settle(p: Page): Promise<void> {
  for (let i = 0; i < 8; i++) await Promise.resolve();
  p.update(() => undefined);
}

async function openLoft(): Promise<Page> {
  page = createPage();
  page.draw(
    <HousePlace
      creatures={SAMPLE_STATE.creatures}
      now={SAMPLE_NOW}
      book={(which) => <p>The {which} page</p>}
    />,
  );
  await settle(page);
  page.click(first(byName(page.root, 'button', /^Loft/)));
  await settle(page);
  return page;
}

function first(list: FakeElement[]): FakeElement {
  const [el] = list;
  if (el === undefined) throw new Error('not found');
  return el;
}

const creature = SAMPLE_STATE.creatures[0];
if (creature === undefined) throw new Error('no sample creature');
const trayCreatures = (root: FakeElement): FakeElement[] => byClass(root, 'vy-mon');

describe('the beds of a room', () => {
  it('marks its root as bounded, the shared box of a place on a page that flows (canvas.css)', async () => {
    page = createPage();
    page.draw(
      <HousePlace
        creatures={SAMPLE_STATE.creatures}
        now={SAMPLE_NOW}
        book={(which) => <p>The {which} page</p>}
      />,
    );
    await settle(page);
    expect(first(byClass(page.root, 'house-place')).getAttribute('data-bounded')).toBe('yes');
  });

  it('shows the creature tray under a room that has a bed, and not in the cutaway or a room without one', async () => {
    page = createPage();
    page.draw(
      <HousePlace
        creatures={SAMPLE_STATE.creatures}
        now={SAMPLE_NOW}
        book={(which) => <p>The {which} page</p>}
      />,
    );
    await settle(page);
    expect(trayCreatures(page.root)).toHaveLength(0);
    page.click(first(byName(page.root, 'button', /^Hearth/)));
    await settle(page);
    expect(trayCreatures(page.root)).toHaveLength(0);
    page.click(first(byClass(first(byClass(page.root, 'hc-stage')), 'drill-back')));
    await settle(page);
    page.click(first(byName(page.root, 'button', /^Loft/)));
    await settle(page);
    expect(trayCreatures(page.root).length).toBe(SAMPLE_STATE.creatures.length);
  });

  it('makes each bed a seat: the sleeper’s is named for who sleeps, a free one says how a creature gets in', async () => {
    const p = await openLoft();
    expect(byName(p.root, 'button', /^Pip, level 7, asleep\. Show this sleeper/)).toHaveLength(1);
    const seats = byClass(p.root, 'cv-target').filter((el) =>
      (el.getAttribute('data-seat') ?? '').startsWith('bed:'),
    );
    expect(seats).toHaveLength(1);
    expect(seats[0]?.getAttribute('data-seat')).toBe('bed:cottage:loft/floor-large-a');
    // The sleeper is only the picture now: no creature button, no popover in your own house.
    expect(byClass(p.root, 'house-creature')).toHaveLength(0);
  });

  it('puts a picked creature to bed with the one request the spot picker used to make, and swaps the sleeper', async () => {
    const p = await openLoft();
    p.click(first(trayCreatures(p.root)));
    await settle(p);
    expect(first(trayCreatures(p.root)).getAttribute('class')).toContain('vy-mon-picked');
    p.click(first(byName(p.root, 'button', /asleep\. Show this sleeper/)));
    await settle(p);
    expect(net.setHousemate).toHaveBeenCalledTimes(1);
    expect(net.setHousemate).toHaveBeenCalledWith('cottage:loft', 'floor-large-a', creature.id);
    // The hand is empty again once it is in bed.
    expect(
      trayCreatures(p.root).some((el) => (el.getAttribute('class') ?? '').includes('picked')),
    ).toBe(false);
  });

  it('puts a picked creature down when it is tapped again, and then a sleeper’s tap opens its drawer instead', async () => {
    const p = await openLoft();
    p.click(first(trayCreatures(p.root)));
    await settle(p);
    p.click(first(trayCreatures(p.root)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /asleep\. Show this sleeper/)));
    await settle(p);
    expect(net.setHousemate).not.toHaveBeenCalled();
    const drawer = first(byClass(p.root, 'pc-page'));
    expect(drawer.getAttribute('data-side')).toBe('right');
    expect(visibleText(drawer)).toContain('Asleep in the Loft');
    // The drawer is the valley's creature drawer: the name once (the title), and no prose about swapping.
    expect(visibleText(drawer)).not.toContain('To swap');
    expect(byClass(drawer, 'cs-doing')).toHaveLength(1);
  });

  it('sends the sleeper home from its drawer with the same request, a null creature', async () => {
    const p = await openLoft();
    p.click(first(byName(p.root, 'button', /asleep\. Show this sleeper/)));
    await settle(p);
    p.click(first(byName(p.root, 'button', 'Send home')));
    await settle(p);
    expect(net.setHousemate).toHaveBeenCalledWith('cottage:loft', 'floor-large-a', null);
    // Sent home: the drawer goes.
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
  });

  it('says how a creature gets into an empty bed instead of opening a picker', async () => {
    net.sleeper = false;
    const p = await openLoft();
    p.click(first(byName(p.root, 'button', /^A bed: nobody sleeps here/)));
    await settle(p);
    expect(visibleText(p.root)).toContain('Pick a creature below, then tap the bed');
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
    expect(net.setHousemate).not.toHaveBeenCalled();
    // And a creature picked, then the bed tapped, goes to bed.
    p.click(first(trayCreatures(p.root)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^A bed: nobody sleeps here/)));
    await settle(p);
    expect(net.setHousemate).toHaveBeenCalledWith('cottage:loft', 'floor-large-a', creature.id);
  });

  it('keeps the spot picker free of any "Who sleeps here" list', async () => {
    const p = await openLoft();
    p.click(first(byName(p.root, 'button', /^Big floor: /)));
    await settle(p);
    expect(byName(p.root, 'button', /Who sleeps here/)).toHaveLength(0);
    expect(visibleText(p.root)).not.toContain('Who sleeps here');
  });

  it('shows one head per step on a phone: a recipe step under a spot has the page’s title and X, and its own Back', async () => {
    const p = await openLoft();
    p.click(first(byName(p.root, 'button', /^Big floor: empty/)));
    await settle(p);
    const heads = (): number => byClass(first(byClass(p.root, 'pc-page')), 'drill-back').length;
    // The picker is the drawer's first step: its head is the title and the X, no Back.
    expect(heads()).toBe(0);
    expect(byClass(first(byClass(p.root, 'pc-page')), 'side-panel-close')).toHaveLength(1);
  });

  it('shows one head per step in a look’s recipe too: the look’s Back is not drawn twice', async () => {
    net.blueprints = ['slate'];
    page = createPage();
    const p = page;
    p.draw(
      <HousePlace
        creatures={SAMPLE_STATE.creatures}
        now={SAMPLE_NOW}
        book={(which) => <p>The {which} page</p>}
      />,
    );
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Looks, /)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Roof look: /)));
    await settle(p);
    const sheet = (): FakeElement => first(byClass(p.root, 'pc-page'));
    // The look picker is the drawer's first step: the title and the X, no Back.
    expect(byClass(sheet(), 'drill-back')).toHaveLength(0);
    expect(byClass(sheet(), 'side-panel-close')).toHaveLength(1);
    p.click(first(byName(sheet(), 'button', /^Slate/)));
    await settle(p);
    p.click(first(byName(sheet(), 'button', /^Make/)));
    await settle(p);
    // The recipe step has its own Back and the page keeps the title and the X: one Back, not two.
    expect(byClass(sheet(), 'drill-back')).toHaveLength(1);
    expect(byClass(sheet(), 'side-panel-close')).toHaveLength(1);
  });
});
