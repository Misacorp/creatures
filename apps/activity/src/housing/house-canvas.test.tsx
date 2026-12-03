import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_STATE } from '../creature-card-sample';
import { byClass, byName, createPage, visibleText, type FakeElement, type Page } from '../test-dom';
import { SAMPLE_NOW, sampleCatalogue, sampleHouse, sampleList, sampleOwn } from './house-sample';

/**
 * The valley's House with housing on, drawn as a place's canvas (`HousePlace`, "A place is a canvas"): the house is the
 * scene, every room and fixture and spot wears one name plate, and every panel is a drawer (on a phone, a page over the scene). The
 * network is a stand-in; the rest is the real component. (The requests it makes are `house-place.test.tsx`.)
 */

vi.mock('./housing-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./housing-api')>()),
  fetchOwnHouse: () => Promise.resolve({ house: sampleHouse(), own: sampleOwn('rich') }),
  fetchHouse: () => Promise.resolve({ house: sampleHouse() }),
  fetchHouses: () => Promise.resolve(sampleList()),
  fetchCatalogue: () => Promise.resolve(sampleCatalogue()),
  markSeen: () => Promise.resolve(),
}));

const { HousePlace } = await import('./HousePlace');
const { aroundPlace, canvasFocusScale } = await import('./RoomFocus');
const { HouseHost } = await import('./HouseHost');

let page: Page | null = null;

beforeEach(() => {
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

async function open(): Promise<Page> {
  page = createPage();
  page.draw(
    <HousePlace
      creatures={SAMPLE_STATE.creatures}
      now={SAMPLE_NOW}
      book={(which) => <p>The {which} page</p>}
    />,
  );
  await settle(page);
  return page;
}

function first(list: FakeElement[]): FakeElement {
  const [el] = list;
  if (el === undefined) throw new Error('not found');
  return el;
}

const plateTexts = (root: FakeElement): string[] =>
  byClass(root, 'cv-plate').map((el) => visibleText(el));

describe('the House tab of the Collection group (the valley off)', () => {
  it('is the same canvas, inside the screen of the tab shell, where the stylesheet gives it a box', async () => {
    page = createPage();
    page.draw(
      <div class="nav-shell">
        <div class="nav-screen">
          <HouseHost
            creatures={SAMPLE_STATE.creatures}
            now={SAMPLE_NOW}
            book={(which) => <p>The {which} page</p>}
          />
        </div>
      </div>,
    );
    for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done, 10));
    await settle(page);
    const screen = first(byClass(page.root, 'nav-screen'));
    const section = first(byClass(screen, 'house-place'));
    expect(section.getAttribute('class')).toContain('pc-host');
    expect(byClass(section, 'pc-root')).toHaveLength(1);
    expect(first(byClass(section, 'house-scene')).getAttribute('data-canvas')).toBe('yes');
    // The same tools as in the valley, no rows and no postcard.
    expect(byClass(section, 'pc-tool').length).toBeGreaterThanOrEqual(5);
    expect(byClass(section, 'vy-row')).toHaveLength(0);
    expect(byClass(section, 'house-postcard-band')).toHaveLength(0);
  });
});

describe('the House place as a canvas', () => {
  it('is the house itself: the cutaway fills the view, no rows, no outside picture, no Back of its own', async () => {
    const p = await open();
    expect(byClass(p.root, 'pc-root')).toHaveLength(1);
    expect(byClass(p.root, 'house-scene')).toHaveLength(1);
    expect(first(byClass(p.root, 'house-scene')).getAttribute('data-canvas')).toBe('yes');
    expect(byClass(p.root, 'vy-row')).toHaveLength(0);
    expect(byClass(p.root, 'house-postcard-band')).toHaveLength(0);
    expect(byName(p.root, 'button', /Back/)).toHaveLength(0);
  });

  it('puts one name plate on every room, the mailbox and the workbench, and one on each collection button', async () => {
    const p = await open();
    const plates = plateTexts(first(byClass(p.root, 'house-scene')));
    for (const name of ['Hearth', 'Loft', 'Mailbox', 'Workbench']) {
      expect(
        plates.filter((t) => t === name),
        name,
      ).toHaveLength(1);
    }
    // The tools (the shared `CanvasTools`, in the overlay) wear one plate each: Build, Bench (the workbench), Looks, Catalogue, Visit, the Mailbox
    // while gifts wait (the sample has gifts) and the Books behind one tool.
    const toolPlates = plateTexts(first(byClass(p.root, 'pc-tools')));
    for (const name of ['Build', 'Bench', 'Looks', 'Catalogue', 'Visit', 'Mailbox', 'Books']) {
      expect(
        toolPlates.filter((t) => t === name),
        name,
      ).toHaveLength(1);
    }
    expect(toolPlates).not.toContain('Journal');
    // One plate per clickable thing: every room button and every fixture holds exactly one.
    for (const el of [...byClass(p.root, 'house-room'), ...byClass(p.root, 'house-fixture')]) {
      expect(byClass(el, 'cv-plate'), el.getAttribute('aria-label') ?? '').toHaveLength(1);
    }
  });

  it('opens Build in a panel (a page on a phone), a part as a step with Back to the parts, then closes it to the scene', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Build, /)));
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    expect(byName(p.root, 'button', 'Pay in')).toHaveLength(0);
    p.click(first(byName(p.root, 'button', /^Cellar, /)));
    await settle(p);
    expect(byName(p.root, 'button', 'Pay in')).toHaveLength(1);
    p.click(first(byClass(p.root, 'drill-back')));
    await settle(p);
    expect(byName(p.root, 'button', 'Pay in')).toHaveLength(0);
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    p.click(first(byClass(p.root, 'drill-back')));
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
    expect(byClass(p.root, 'house-room').length).toBeGreaterThan(0);
  });

  it('opens the mailbox from the yard and the Journal from its button, each as the panel of its side', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Mailbox/)));
    await settle(p);
    const page1 = first(byClass(p.root, 'pc-page'));
    expect(page1.getAttribute('data-side')).toBe('right');
    expect(page1.getAttribute('aria-label')).toBe('Mailbox');
    p.click(first(byClass(p.root, 'drill-back')));
    await settle(p);
    // The books are one tool; Journal is a row of its drawer, then a step with Back to the list.
    p.click(first(byName(p.root, 'button', /^Books, /)));
    await settle(p);
    const page2 = first(byClass(p.root, 'pc-page'));
    expect(page2.getAttribute('data-side')).toBe('left');
    p.click(first(byName(p.root, 'button', /^Journal/)));
    await settle(p);
    expect(visibleText(first(byClass(p.root, 'pc-page')))).toContain('The journal page');
  });

  it('focuses a room with a plate on each spot, and a spot opens its choices in the right panel', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Hearth/)));
    await settle(p);
    expect(byClass(p.root, 'house-scene')).toHaveLength(0);
    const spots = byClass(p.root, 'house-spot');
    expect(spots.length).toBeGreaterThanOrEqual(8);
    for (const el of spots) {
      expect(byClass(el, 'cv-plate'), el.getAttribute('aria-label') ?? '').toHaveLength(1);
    }
    p.click(first(byName(p.root, 'button', /^Small floor: Cosy Chair/)));
    await settle(p);
    expect(first(byClass(p.root, 'pc-page')).getAttribute('data-side')).toBe('right');
    expect(byName(p.root, 'button', /^Empty/).length).toBeGreaterThan(0);
  });

  it('shows no greyed gold button on a spot that already is what it would be set to', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Hearth/)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Small floor: Cosy Chair/)));
    await settle(p);
    // Choosing "Empty" on a spot holding the chair offers "Empty the spot"; choosing the chair itself (already here) offers nothing.
    expect(byName(p.root, 'button', /^Place here|^Move here/)).toHaveLength(0);
    expect(byName(p.root, 'button', /Already/)).toHaveLength(0);
  });

  it('opens a look (the roof) as the right panel, from the Looks tool (no strip under the scene)', async () => {
    const p = await open();
    expect(byClass(first(byClass(p.root, 'pc-below')), 'house-chips')).toHaveLength(0);
    p.click(first(byName(p.root, 'button', /^Looks, /)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Roof look: /)));
    await settle(p);
    expect(first(byClass(p.root, 'pc-page')).getAttribute('data-side')).toBe('right');
  });

  it('lists the houses in the left panel and walks into one as a canvas of its own', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Visit, /)));
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    p.click(first(byName(p.root, 'button', /^Mika/)));
    await settle(p);
    expect(byClass(p.root, 'house-visit')).toHaveLength(1);
    expect(byClass(p.root, 'pc-root')).toHaveLength(1);
    expect(byName(p.root, 'button', /^The guestbook/)).toHaveLength(1);
  });

  it('puts the collection buttons in the canvas’s own overlay, outside the scene, marked as panning nothing', async () => {
    const p = await open();
    const overlay = first(byClass(p.root, 'pc-overlay'));
    const tools = byClass(overlay, 'pc-tool');
    expect(tools.length).toBeGreaterThanOrEqual(5);
    expect(first(byClass(overlay, 'pc-tools')).getAttribute('data-no-pan')).toBe('yes');
    expect(byClass(first(byClass(p.root, 'pc-main')), 'pc-tool')).toHaveLength(0);
  });

  it('keeps every spot reachable by name; its plate is there for the style to show while looked at', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Hearth/)));
    await settle(p);
    for (const el of byClass(p.root, 'house-spot')) {
      expect(el.getAttribute('aria-label') ?? '').toMatch(/\S/);
    }
    // The room fills the stage (a canvas), and its look chips are the strip under it, not inside the stage.
    expect(first(byClass(p.root, 'house-focus')).getAttribute('data-canvas')).toBe('yes');
    expect(byClass(first(byClass(p.root, 'hc-stage')), 'house-chips')).toHaveLength(0);
    expect(byClass(first(byClass(p.root, 'pc-below')), 'house-chips')).toHaveLength(0);
    // Its looks are behind the one Looks tool, which stays in the room.
    expect(byName(p.root, 'button', /^Looks, /)).toHaveLength(1);
  });

  it('Escape with a drawer open closes only the drawer: the room stays', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Hearth/)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Small floor: Cosy Chair/)));
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    p.key(first(byClass(p.root, 'pc-page')), 'Escape');
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
    expect(byClass(p.root, 'house-focus')).toHaveLength(1);
    expect(byClass(p.root, 'house-scene')).toHaveLength(0);
  });

  it('Back from a room closes the drawer that belonged to it, so a spot’s choices never stay over the cutaway', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Hearth/)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Small floor: Cosy Chair/)));
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(1);
    // The room's own Back (in the stage, hidden behind a phone's page) takes the room and its drawer away together.
    p.click(first(byClass(first(byClass(p.root, 'hc-stage')), 'drill-back')));
    await settle(p);
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
    expect(byClass(p.root, 'house-scene')).toHaveLength(1);
  });
});

describe('the drawers share one state (`usePlaceDrawers`)', () => {
  it('a spot’s choices take the place of the yard’s mailbox in the right drawer', async () => {
    const p = await open();
    // (A phone shows one page at a time: the top drawer.)
    p.click(first(byName(p.root, 'button', /^Mailbox, /)));
    await settle(p);
    expect(byName(p.root, 'button', /^Collect/)).toHaveLength(1);
    // The page hides the scene: close it, go into a room and open a spot.
    p.click(first(byClass(p.root, 'drill-back')));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Hearth/)));
    await settle(p);
    p.click(first(byName(p.root, 'button', /^Small floor: Cosy Chair/)));
    await settle(p);
    expect(byName(p.root, 'button', /^Collect/)).toHaveLength(0);
    expect(byClass(p.root, 'hp-spot').length).toBeGreaterThan(0);
  });
});

describe('the catalogue in a canvas', () => {
  it('opens a tile’s card as a step of the list (Back returns), never as a popover over the drawer', async () => {
    const p = await open();
    p.click(first(byName(p.root, 'button', /^Catalogue, /)));
    await settle(p);
    const tile = first(byClass(first(byClass(p.root, 'pc-page')), 'supply-cell'));
    p.click(tile);
    await settle(p);
    expect(byClass(p.root, 'popover')).toHaveLength(0);
    expect(byClass(p.root, 'ps-step')).toHaveLength(1);
    p.click(first(byClass(p.root, 'drill-back')));
    await settle(p);
    expect(byClass(p.root, 'ps-step')).toHaveLength(0);
    expect(byClass(first(byClass(p.root, 'pc-page')), 'supply-cell').length).toBeGreaterThan(0);
  });
});

describe('a room in a canvas', () => {
  it('is drawn at the largest whole scale that fits the stage both ways (never under 1, at most 10)', () => {
    // A one-cell room (112 x 64) on a phone stage 390 x 560: width allows 3, height allows 8.
    // (On a phone, with no drawer, a room may overflow 8% of its width on each side: 402 / 112 / 0.84 is 4.27.)
    expect(canvasFocusScale(390, 560, 112, 64, 0, true)).toBe(4);
    expect(canvasFocusScale(390, 560, 112, 64)).toBe(3);
    // The same room on a wide stage 1100 x 650: width allows 9, height 10: the width is the limit.
    expect(canvasFocusScale(1100, 650, 112, 64)).toBe(9);
    expect(canvasFocusScale(3000, 3000, 112, 64)).toBe(10);
    // A tall stage is not the limit; a short one is.
    expect(canvasFocusScale(1100, 200, 112, 64)).toBe(3);
    // A room 8% too wide for the phone takes the next scale: 116 x 3 is 348 in a stage 338 wide.
    expect(canvasFocusScale(338, 560, 116, 64, 0, true)).toBe(3);
    // Too wide for the phone at 2: it is 1 (a room never pans; the house goes on around it).
    expect(canvasFocusScale(390, 560, 336, 64)).toBe(1);
    // A phone never draws a room under 2 (a room too wide for it pans sideways instead).
    expect(canvasFocusScale(390, 560, 336, 64, 0, true, 2)).toBe(2);
  });

  it('leaves room for the drawer on a wide window, so an open drawer never covers half of it', () => {
    // 1280 wide, a 22 rem drawer: 1280 - 352 = 928 -> a 228 px room is 4x, not the 5x the whole width allows.
    expect(canvasFocusScale(1280, 700, 228, 128)).toBe(5);
    expect(canvasFocusScale(1280, 700, 228, 128, 352)).toBe(4);
  });

  it('puts the house around it: the room in the middle of the stage, the plane never showing its own edge', () => {
    const plane = { width: 400, height: 400 };
    const stage = { width: 338, height: 560 };
    // A room in the middle of the plane is centred.
    const mid = aroundPlace({ x: 150, y: 150, w: 100, h: 64 }, plane, 2, stage);
    expect(mid.roomLeft + 100).toBe(stage.width / 2);
    expect(mid.roomTop + 64).toBe(stage.height / 2);
    // With a drawer's width reserved on the right, the room is centred in what the drawer leaves clear.
    const beside = aroundPlace({ x: 150, y: 150, w: 100, h: 64 }, plane, 2, stage, 100);
    expect(beside.roomLeft + 100).toBe((stage.width - 100) / 2);
    // A left drawer too: the room is centred between the two.
    const between = aroundPlace({ x: 150, y: 150, w: 100, h: 64 }, plane, 2, stage, 60, 40);
    expect(between.roomLeft + 100).toBe(40 + (stage.width - 40 - 60) / 2);
    // A room at the plane's far corner is moved in until the plane's edge meets the stage's.
    const corner = aroundPlace({ x: 300, y: 336, w: 100, h: 64 }, plane, 2, stage);
    expect(corner.planeLeft).toBe(stage.width - plane.width * 2);
    expect(corner.planeTop).toBe(stage.height - plane.height * 2);
    // A room at the near corner: the plane's top left stays at the stage's.
    expect(aroundPlace({ x: 0, y: 0, w: 100, h: 64 }, plane, 2, stage).planeLeft).toBe(0);
  });
});
