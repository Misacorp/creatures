/**
 * The three taste variations of the creature page (CG02 `PAGE_LAYOUT`, CG03 `SLOT_SHAPE`, CG08 `EQUIP_BEAT`): each ships with the default A
 * (today's look, drawn exactly as before) and B reachable by configuration, which these tests use. Misa picks; the loser is deleted in one edit.
 */
import { useMemo, useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Creature } from './api';
import { CreaturePage, type CardActions } from './CreaturePage';
import { cardDomId } from './creature-card-view';
import { beatChanges, beatStats, BEAT_FRAMES, tickValue } from './creature-page/equip-beat';
import { EquipBeat } from './creature-page/EquipBeat';
import { heroScale } from './creature-page/CreatureHero';
import { wornFromBag } from './creature-page/bag-sample';
import { pageScene, type SceneKind } from './creature-page/sample';
import { EQUIP_BEAT, PAGE_LAYOUT, SLOT_SHAPE } from './creature-page/taste';
import { wornItemOf } from './gear-view';
import {
  GEAR_SEEN_KEY,
  isFresh,
  loadSeen,
  withOpened,
  useGearSeen,
  type GearSeen,
} from './gear-seen';
import { InventoryGrid } from './InventoryGrid';
import { PopoverHost } from './PopoverHost';
import { useMultiSelect } from './ui/multi-select';
import {
  byClass,
  byName,
  byRole,
  createPage,
  find,
  visibleText,
  type FakeElement,
  type Page,
} from './test-dom';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
});

function first(list: FakeElement[]): FakeElement {
  const [el] = list;
  if (el === undefined) throw new Error('not found');
  return el;
}

function actions(overrides: Partial<CardActions> = {}): CardActions {
  return {
    onEquip: vi.fn(() => Promise.resolve(true)),
    onRibbon: vi.fn(),
    onEvolve: vi.fn(),
    onRename: vi.fn(),
    onNote: vi.fn(),
    onLounge: vi.fn(),
    onSlotTalent: vi.fn(),
    onKnack: vi.fn(() => Promise.resolve('saved' as const)),
    onLearnTalentV2: vi.fn(),
    onSlotTalentV2: vi.fn(),
    ...overrides,
  };
}

/** A tag-by-tag text of a drawn tree: tag, sorted attributes, children. Two trees with the same text are the same markup. */
function markup(el: FakeElement): string {
  const attrs = [...el.attributes].sort(([a], [b]) => a.localeCompare(b));
  const inner = el.childNodes
    .map((node) =>
      'localName' in node
        ? markup(node as FakeElement)
        : String((node as unknown as { data: string }).data),
    )
    .join('');
  return `<${el.localName}${attrs.map(([k, v]) => ` ${k}="${v}"`).join('')}>${inner}</${el.localName}>`;
}

type Look = { layout?: 'A' | 'B'; slotShape?: 'A' | 'B'; equipBeat?: 'A' | 'B' };

function drawPage(kind: SceneKind, look: Look = {}, over: Partial<CardActions> = {}): FakeElement {
  // A popover needs a window to place itself in.
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: false }),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  page = createPage();
  const scene = pageScene(kind, { bait: 100 });
  page.draw(
    <PopoverHost onOpenHowTo={() => undefined}>
      <CreaturePage
        creature={scene.creature}
        state={scene.state}
        gear={scene.gear}
        busy={false}
        actions={actions(over)}
        focus={null}
        onBack={() => undefined}
        onAnswerCatch={() => undefined}
        {...look}
      />
    </PopoverHost>,
  );
  return first(
    find(page.root, (el) => el.getAttribute('id') === `${cardDomId(scene.creature.id)}-page`),
  );
}

describe('the defaults are today', () => {
  it('every switch is A', () => {
    expect(PAGE_LAYOUT).toBe('A');
    expect(SLOT_SHAPE).toBe('A');
    expect(EQUIP_BEAT).toBe('A');
  });

  it('draws the page the same with nothing said and with every switch A, and none of B', () => {
    const plain = markup(drawPage('v2: Knack saved'));
    page?.unmount();
    const a = markup(drawPage('v2: Knack saved', { layout: 'A', slotShape: 'A', equipBeat: 'A' }));
    expect(a).toBe(plain);
    for (const b of [
      'cp-b',
      'cp-hero',
      'cp-loadout',
      'slot-tile',
      'equip-beat',
      'item-tile-new',
      'cc-knack',
    ]) {
      expect(plain).not.toMatch(new RegExp(`(^|[" ])${b}([" ]|$)`));
    }
    // Today's three slot looks and its framed page.
    for (const was of ['gear-list', 'slot-row', 'creature-page pix-panel', 'cp-title']) {
      expect(plain).toContain(was);
    }
  });
});

describe('CG02 B: the page leads with the creature', () => {
  it('draws a big figure, the name once, one loadout strip and no frame of its own', () => {
    const root = drawPage('v2: Knack saved', { layout: 'B' });
    expect(byClass(root, 'cp-hero')).toHaveLength(1);
    expect(byClass(root, 'cp-figure')).toHaveLength(1);
    expect(root.getAttribute('class')).toContain('cp-b');
    expect(byClass(root, 'cp-loadout')).toHaveLength(1);
    // The card's loadout part: the Knack, three gear tiles and the talents.
    const strip = first(byClass(root, 'cp-loadout'));
    expect(byClass(strip, 'cc-slot')).toHaveLength(4);
    expect(byClass(strip, 'cc-talents')).toHaveLength(1);
    // One name: a single h2, and no species tag beside it.
    expect(find(root, (e) => e.localName === 'h2')).toHaveLength(1);
  });

  it('folds Stats and About behind a tap, closed', () => {
    const root = drawPage('v2: Knack saved', { layout: 'B' });
    const folds = byClass(root, 'acc');
    const titles = folds.map((f) => visibleText(f).slice(0, 8));
    expect(titles.some((t) => t.startsWith('Stats'))).toBe(true);
    expect(titles.some((t) => t.startsWith('About'))).toBe(true);
    const stats = first(folds.filter((f) => visibleText(f).startsWith('Stats')));
    expect(stats.getAttribute('class')).toContain('closed');
    // The Stats are not a heading of their own any more.
    expect(byClass(root, 'cp-title').map(visibleText)).not.toContain('Stats');
  });

  it('chooses a whole scale that keeps the larger side within the box, never below the floor', () => {
    expect(heroScale({ width: 16, height: 16 })).toBe(10);
    expect(heroScale({ width: 24, height: 20 })).toBe(6);
    expect(heroScale({ width: 48, height: 40 })).toBe(4);
    for (const w of [8, 12, 16, 20, 24, 32, 48]) {
      expect(Number.isInteger(heroScale({ width: w, height: w }))).toBe(true);
    }
  });

  it('takes the gear tile to its picker', () => {
    const root = drawPage('v2: Knack saved', { layout: 'B' });
    const strip = first(byClass(root, 'cp-loadout'));
    const hat = first(byName(strip, 'button', /^Hat: /));
    page?.click(hat);
    expect(find(root, (e) => e.getAttribute('role') === 'dialog').length).toBeGreaterThan(0);
  });
});

describe('CG03 B: one slot shape', () => {
  it('draws the Knack, gear and talents as tiles, and none of the three old shapes', () => {
    const root = drawPage('v2: Knack saved', { slotShape: 'B' });
    const text = markup(root);
    expect(byClass(root, 'slot-tile').length).toBeGreaterThanOrEqual(6);
    for (const was of ['gear-list', 'slot-row', 'knack-slot', 'find-row']) {
      expect(text).not.toContain(was);
    }
    // Three groups, each a row of tiles.
    expect(byClass(root, 'slot-tiles')).toHaveLength(3);
  });

  it('draws empty as a dashed tile with a plus and locked as a padlock and the level', () => {
    const root = drawPage('level 8', { slotShape: 'B' });
    const empty = byClass(root, 'slot-tile').filter((t) =>
      (t.getAttribute('class') ?? '').includes('empty'),
    );
    expect(empty.length).toBeGreaterThan(0);
    for (const tile of empty) expect(visibleText(tile)).toBe('+');
    const locked = byClass(root, 'slot-tile').filter((t) =>
      (t.getAttribute('class') ?? '').includes('locked'),
    );
    expect(locked.length).toBeGreaterThan(0);
    for (const tile of locked) {
      expect(byClass(tile, 'lock-icon')).toHaveLength(1);
      expect(visibleText(tile)).toMatch(/^Lv \d+$/);
    }
  });

  it('shows the description on a tap in the shared popover, with Change under it', () => {
    const root = drawPage('v2: Knack saved', { slotShape: 'B' });
    const filled = first(
      byClass(root, 'slot-tile').filter(
        (t) =>
          t.localName === 'button' && (t.getAttribute('aria-label') ?? '').startsWith('Knack: '),
      ),
    );
    page?.click(filled);
    const layer = first(
      find(page?.document.body as FakeElement, (e) =>
        (e.getAttribute('class') ?? '').includes('popover-layer'),
      ),
    );
    expect(byClass(layer, 'pop-title').length).toBe(1);
    expect(byClass(layer, 'pop-action').map(visibleText)).toEqual(['Change']);
    // Change opens the Knack picker.
    page?.click(first(byClass(layer, 'pop-action')));
    expect(find(root, (e) => e.getAttribute('role') === 'dialog').length).toBeGreaterThan(0);
  });

  it('takes an empty tile straight to its picker', () => {
    const root = drawPage('level 8', { slotShape: 'B' });
    const empty = first(
      byClass(root, 'slot-tile').filter(
        (t) => t.localName === 'button' && (t.getAttribute('class') ?? '').includes('empty'),
      ),
    );
    page?.click(empty);
    expect(find(root, (e) => e.getAttribute('role') === 'dialog').length).toBeGreaterThan(0);
  });

  it('combines with the B layout: the strip and the tiles are on one page', () => {
    const root = drawPage('v2: Knack saved', { layout: 'B', slotShape: 'B' });
    expect(byClass(root, 'cp-loadout')).toHaveLength(1);
    expect(byClass(root, 'slot-tiles')).toHaveLength(3);
  });
});

describe('CG08 B: the beat when a piece goes on', () => {
  it('counts the stats a piece changed and holds them until the tile has landed', () => {
    const scene = pageScene('level 15');
    const before = beatStats(scene.creature);
    const bumped: Creature = {
      ...scene.creature,
      statsWithGear: { ...scene.creature.statsWithGear, hp: scene.creature.statsWithGear.hp + 10 },
    };
    const changes = beatChanges(before, beatStats(bumped));
    expect(changes).toEqual([
      {
        label: 'HP',
        from: scene.creature.statsWithGear.hp,
        to: scene.creature.statsWithGear.hp + 10,
      },
    ]);
    expect(tickValue(100, 110, 0)).toBe(100);
    expect(tickValue(100, 110, BEAT_FRAMES / 2)).toBe(100);
    expect(tickValue(100, 110, BEAT_FRAMES - 1)).toBeGreaterThan(100);
    expect(tickValue(100, 110, BEAT_FRAMES)).toBe(110);
  });

  function piece() {
    const scene = pageScene('level 15');
    const worn = scene.creature.gear[0];
    if (worn === undefined) throw new Error('the sample wears something');
    return wornItemOf(worn, scene.gear.items);
  }

  const reduce = (reduced: boolean) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: reduced,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  };

  it('shows the end state at once with reduced motion', () => {
    reduce(true);
    page = createPage();
    page.draw(
      <EquipBeat
        piece={piece()}
        changes={[{ label: 'HP', from: 100, to: 112 }]}
        onDone={() => undefined}
      />,
    );
    const beat = first(byClass(page.root, 'equip-beat'));
    expect(beat.getAttribute('data-frame')).toBe(String(BEAT_FRAMES));
    expect(visibleText(beat)).toContain('112');
    expect(visibleText(beat)).toContain('+12');
  });

  it('starts at the first frame without it, and a tap anywhere skips to the end and then clears, never stopped', () => {
    reduce(false);
    page = createPage();
    const heard = new Map<string, (event: unknown) => void>();
    const document = page.document;
    Reflect.set(document, 'addEventListener', (type: string, listener: (e: unknown) => void) => {
      heard.set(type, listener);
    });
    const done = vi.fn();
    page.draw(
      <EquipBeat piece={piece()} changes={[{ label: 'HP', from: 100, to: 112 }]} onDone={done} />,
    );
    const beat = first(byClass(page.root, 'equip-beat'));
    expect(beat.getAttribute('data-frame')).toBe('0');
    expect(visibleText(beat)).toContain('100');
    const tap = { stopPropagation: vi.fn(), preventDefault: vi.fn() };
    page.update(() => heard.get('pointerdown')?.(tap));
    expect(first(byClass(page.root, 'equip-beat')).getAttribute('data-frame')).toBe(
      String(BEAT_FRAMES),
    );
    expect(done).not.toHaveBeenCalled();
    page.update(() => heard.get('pointerdown')?.(tap));
    expect(done).toHaveBeenCalledTimes(1);
    // It never takes the tap from what is under it.
    expect(tap.stopPropagation).not.toHaveBeenCalled();
    expect(tap.preventDefault).not.toHaveBeenCalled();
  });

  it('is a line in the page: no overlay layer to block the next tap', () => {
    reduce(true);
    page = createPage();
    page.draw(<EquipBeat piece={piece()} changes={[]} onDone={() => undefined} />);
    const beat = first(byClass(page.root, 'equip-beat'));
    expect(beat.getAttribute('role')).toBe('status');
    expect(find(page.root, (e) => e.getAttribute('aria-modal') === 'true')).toHaveLength(0);
  });

  /** The page with a bag: putting the Charm on changes the creature the way the server would (it wears it, its HP goes up). */
  function Wardrobe({ look, fail = false }: { look: 'A' | 'B'; fail?: boolean }) {
    const scene = useMemo(() => pageScene('level 15'), []);
    const [now, setNow] = useState(scene);
    const onEquip: CardActions['onEquip'] = (gearId, creatureId) => {
      if (fail) return Promise.resolve(false);
      const items = now.gear.items.map((i) =>
        i.id === gearId ? { ...i, equippedOn: creatureId } : i,
      );
      const creature: Creature = {
        ...now.creature,
        gear: wornFromBag(items, now.creature.id),
        statsWithGear: { ...now.creature.statsWithGear, hp: now.creature.statsWithGear.hp + 9 },
      };
      setNow({ ...now, creature, gear: { ...now.gear, items } });
      return Promise.resolve(true);
    };
    return (
      <CreaturePage
        creature={now.creature}
        state={{ ...now.state, creatures: [now.creature] }}
        gear={now.gear}
        busy={false}
        actions={actions({ onEquip })}
        focus={null}
        onBack={() => undefined}
        onAnswerCatch={() => undefined}
        equipBeat={look}
        slotShape="B"
      />
    );
  }

  async function putCharmOn(look: 'A' | 'B', fail = false): Promise<FakeElement> {
    reduce(true);
    page = createPage();
    page.draw(
      <PopoverHost onOpenHowTo={() => undefined}>
        <Wardrobe look={look} fail={fail} />
      </PopoverHost>,
    );
    const root = page.root;
    // The empty Charm tile goes straight to the picker.
    page.click(first(byName(root, 'button', /^Charm: /)));
    const dialog = first(byRole(root, 'dialog'));
    page.click(first(byName(dialog, 'button', /^Cinder Charm, item level 14/)));
    page.click(first(byName(dialog, 'button', 'Equip')));
    if (!fail) {
      await vi.waitFor(() => {
        expect(byRole(root, 'dialog')).toHaveLength(0);
      });
    } else {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return root;
  }

  it('beats once the piece is on the creature, with the number it changed (B)', async () => {
    const root = await putCharmOn('B');
    const beat = first(byClass(root, 'equip-beat'));
    expect(visibleText(beat)).toContain('Cinder Charm');
    expect(visibleText(beat)).toContain('+9');
    // It sits in the Gear block, a line in the page.
    expect(find(root, (e) => (e.getAttribute('class') ?? '').includes('equip-beat'))).toHaveLength(
      1,
    );
  });

  it('does not beat when the equip fails, and the picker stays', async () => {
    const root = await putCharmOn('B', true);
    expect(byClass(root, 'equip-beat')).toHaveLength(0);
    expect(byRole(root, 'dialog').length).toBeGreaterThan(0);
  });

  it('does not beat in A', async () => {
    const root = await putCharmOn('A');
    expect(byClass(root, 'equip-beat')).toHaveLength(0);
  });
});

describe('CG08 B: the "New" mark in the bag', () => {
  const store = (): Map<string, string> => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => {
        kept.set(k, v);
      },
    });
    return kept;
  };
  const item = (id: string, createdAt: number, equippedOn: string | null = null) => ({
    id,
    createdAt,
    equippedOn,
  });

  it('starts at the first look, so a bag that was already full is not new', () => {
    const kept = store();
    const seen = loadSeen(5000);
    expect(seen).toEqual({ since: 5000, opened: [] });
    expect(JSON.parse(kept.get(GEAR_SEEN_KEY) ?? 'null')).toEqual(seen);
    expect(loadSeen(9000).since).toBe(5000);
    expect(isFresh(item('old', 4000), seen)).toBe(false);
    expect(isFresh(item('found', 6000), seen)).toBe(true);
  });

  it('is new until opened once, and never when worn', () => {
    const seen: GearSeen = { since: 100, opened: [] };
    expect(isFresh(item('a', 200), seen)).toBe(true);
    expect(isFresh(item('a', 200), withOpened(seen, 'a'))).toBe(false);
    expect(isFresh(item('a', 200, 'c1'), seen)).toBe(false);
    const once = withOpened(seen, 'a');
    expect(withOpened(once, 'a')).toBe(once);
  });

  it('recovers from bad stored data and from no storage', () => {
    const kept = store();
    kept.set(GEAR_SEEN_KEY, '{"since":"x"}');
    expect(loadSeen(7).since).toBe(7);
    vi.stubGlobal('localStorage', undefined);
    expect(loadSeen(8)).toEqual({ since: 8, opened: [] });
  });

  function Bag({
    look,
    items,
  }: {
    look: 'A' | 'B';
    items: ReturnType<typeof pageScene>['gear']['items'];
  }) {
    const selection = useMultiSelect(items.map((i) => i.id));
    return (
      <InventoryGrid
        items={items}
        creatures={[]}
        openId={null}
        selection={selection}
        onOpen={() => undefined}
        equipBeat={look}
      />
    );
  }

  it('marks a found piece in B and clears the mark when it is opened; A never marks', () => {
    const kept = store();
    kept.set(GEAR_SEEN_KEY, JSON.stringify({ since: 0, opened: [] }));
    const scene = pageScene('level 15');
    const items = scene.gear.items
      .filter((i) => i.equippedOn === null)
      .slice(0, 3)
      .map((i, n) => ({ ...i, createdAt: 10 + n }));
    page = createPage();
    page.draw(<Bag look="A" items={items} />);
    expect(byClass(page.root, 'item-tile-new')).toHaveLength(0);
    // The first look decides (a hook's state starts once): a fresh page for B.
    page.unmount();
    page = createPage();
    page.draw(<Bag look="B" items={items} />);
    expect(byClass(page.root, 'item-tile-new')).toHaveLength(3);
    const tile = first(byClass(page.root, 'item-tile'));
    expect(tile.getAttribute('aria-label')).toContain('new');
    page.click(tile);
    expect(byClass(page.root, 'item-tile-new')).toHaveLength(2);
    expect((JSON.parse(kept.get(GEAR_SEEN_KEY) ?? '{}') as GearSeen).opened).toHaveLength(1);
  });

  it('keeps both of two opens in one render', () => {
    const kept = store();
    kept.set(GEAR_SEEN_KEY, JSON.stringify({ since: 0, opened: [] }));
    let api: ReturnType<typeof useGearSeen> | undefined;
    function Probe() {
      api = useGearSeen(true);
      return null;
    }
    page = createPage();
    page.draw(<Probe />);
    page.update(() => {
      api?.open('a');
      api?.open('b');
    });
    expect((JSON.parse(kept.get(GEAR_SEEN_KEY) ?? '{}') as GearSeen).opened).toEqual(['a', 'b']);
  });

  it('reads and writes nothing in A', () => {
    const kept = store();
    function Probe() {
      useGearSeen(false);
      return null;
    }
    page = createPage();
    page.draw(<Probe />);
    expect(kept.size).toBe(0);
  });
});
