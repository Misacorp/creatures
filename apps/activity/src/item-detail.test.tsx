import { content } from '@creatures/game';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Creature } from './api';
import { sampleCreature } from './creature-card-sample';
import { sampleItem } from './creature-page/bag-sample';
import { ItemDetail } from './ItemDetail';
import type { GearActions } from './gear-actions';
import type { GearItem } from './gear-types';
import {
  byClass,
  byName,
  byRole,
  createPage,
  find,
  nameOf,
  visibleText,
  type FakeElement,
  type Page,
} from './test-dom';

/**
 * The Workshop item drawer's content: the item card (who wears it, for a worn item), Details, and the card's actions: the gold
 * Equip (a worn item: Take off), which opens the creature list (a pick equips right away, "Take off" is its first option for a worn
 * item, "Change" opens the same list), and last the red "Dismantle" (2026-10-27: the same flow as dismantling from the bag, for this
 * one item, inside the card; the actions are the card's footer, CG07).
 * These tests draw the real `ItemDetail` over the fake DOM.
 */

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function first(list: FakeElement[]): FakeElement {
  const [el] = list;
  if (el === undefined) throw new Error('not found');
  return el;
}

const guard = content.creatures.find((c) => c.role === 'guard');
if (guard === undefined) throw new Error('the content has no guard');

function creature(id: string, over: Partial<Creature> = {}): Creature {
  return { ...sampleCreature('growing'), id, nickname: id, gear: [], ...over };
}

const high = creature('high', { level: 12 });
const mid = creature('mid', { level: 8 });
const low = creature('low', { level: 3 });
const away = creature('away', { level: 20, away: true, busy: { kind: 'expedition', id: 'x' } });
const job = creature('job', { level: 20, busy: { kind: 'job', id: 'y' } });
const ROSTER = [low, away, mid, job, high];

/** A Hat of item level 5 (anyone of level 5 and up can wear it). */
function hat(equippedOn: string | null = null): GearItem {
  return { ...sampleItem('hat-1', 'trail-cap', 'common', 5, []), equippedOn };
}

function actionsOf(over: Partial<GearActions> = {}): GearActions {
  return {
    equip: vi.fn(() => Promise.resolve(undefined)),
    equipBest: () => Promise.resolve(undefined),
    checkDismantle: () => Promise.resolve({ locked: [] }),
    dismantlePile: () => Promise.resolve(undefined),
    dismissNotice: () => Promise.resolve(undefined),
    startJob: () => Promise.resolve(undefined),
    previewCraft: () => new Promise(() => undefined),
    previewDismantle: () => new Promise(() => undefined),
    claimJob: () => Promise.resolve(undefined),
    ...over,
  } as unknown as GearActions;
}

function draw(
  item: GearItem,
  actions: GearActions,
  busy = false,
  creatures: readonly Creature[] = ROSTER,
  onDismantle: (() => void) | null = null,
  focusDismantle = false,
): Page {
  page = createPage();
  page.draw(
    <ItemDetail
      item={item}
      creatures={creatures}
      busy={busy}
      actions={actions}
      focusDismantle={focusDismantle}
      {...(onDismantle === null ? {} : { onDismantle })}
    />,
  );
  return page;
}

/** The card's gold action: Equip (an item in the bag) or Take off (a worn one). */
const equip = (p: Page): FakeElement => first(byClass(p.root, 'item-equip'));
/** "Change" on the Worn by row: opens the Equip on list for a worn item. */
const change = (p: Page): FakeElement => first(byClass(p.root, 'equip-change'));
const options = (p: Page): FakeElement[] => byRole(p.root, 'option');
const optionOf = (p: Page, name: string): FakeElement =>
  first(options(p).filter((o) => visibleText(o).startsWith(name)));

describe('the item drawer content', () => {
  it('has the card, then Details, then the actions: gold Equip first, the red Dismantle last', () => {
    const p = draw(hat(), actionsOf(), false, ROSTER, () => undefined);
    const text = visibleText(p.root);
    expect(text.indexOf('Trail Cap')).toBeGreaterThanOrEqual(0);
    expect(text.indexOf('Details')).toBeGreaterThan(text.indexOf('Trail Cap'));
    expect(text.indexOf('Dismantle')).toBeGreaterThan(text.indexOf('Details'));
    // The actions are the last block, in a row of their own: one gold action, then the red destructive one.
    const last = p.root.childNodes[p.root.childNodes.length - 1] as FakeElement;
    expect(last.getAttribute('class')).toContain('item-actions');
    const buttons = find(last, (e) => e.localName === 'button');
    expect(buttons.map((el) => visibleText(el))).toEqual(['Equip', 'Dismantle']);
    expect(buttons[0]?.getAttribute('class')).toContain('primary');
    expect(buttons[1]?.getAttribute('class')).toContain('danger');
    expect(buttons[1]?.getAttribute('class')).not.toContain('primary');
    // No marks any more: nothing says "Mark" or "Marked" on the card.
    expect(text).not.toContain('Mark for dismantling');
    expect(text).not.toContain('Marked');
  });

  it('has no "Needs level" line, and none of the old Give to another or Cancel buttons', () => {
    const p = draw(hat('mid'), actionsOf());
    expect(visibleText(p.root)).not.toContain('Needs level');
    for (const name of ['Give to another', 'Cancel']) {
      expect(byName(p.root, 'button', name), name).toHaveLength(0);
    }
  });

  it('sets the pixel font once, on the section (and the long Details text opts out)', () => {
    const p = draw(hat(), actionsOf());
    const section = first(byClass(p.root, 'item-detail'));
    expect(section.getAttribute('class')).toContain('pix-panel');
    expect(first(byClass(p.root, 'idc')).getAttribute('class')).toContain('pix-panel');
    expect(first(byClass(p.root, 'item-details')).getAttribute('class')).toContain('prose');
  });
});

describe('the Equip action and the Equip on list', () => {
  it('is the gold Equip when nobody wears the item, with no Worn by row', () => {
    const p = draw(hat(), actionsOf());
    expect(visibleText(equip(p))).toBe('Equip');
    expect(equip(p).localName).toBe('button');
    expect(equip(p).getAttribute('class')).toContain('primary');
    expect(visibleText(p.root)).not.toContain('Worn by');
    expect(byClass(p.root, 'equip-change')).toHaveLength(0);
  });

  it("shows the wearer's name with Change when the item is worn, and the gold action is Take off", () => {
    const p = draw(hat('mid'), actionsOf());
    expect(visibleText(first(byClass(p.root, 'equip-on')))).toContain('Worn by');
    expect(visibleText(first(byClass(p.root, 'equip-wearer')))).toBe('mid');
    expect(visibleText(change(p))).toBe('Change');
    expect(visibleText(equip(p))).toBe('Take off');
    expect(equip(p).getAttribute('class')).toContain('primary');
  });

  it('is switched off while an action is running', () => {
    const p = draw(hat(), actionsOf(), true);
    expect(equip(p).hasAttribute('disabled')).toBe(true);
    p.unmount();
    page = null;
    const worn = draw(hat('mid'), actionsOf(), true);
    expect(equip(worn).hasAttribute('disabled')).toBe(true);
    expect(change(worn).hasAttribute('disabled')).toBe(true);
  });

  it('takes a worn item off right away, with no creature, and opens no list', () => {
    const actions = actionsOf();
    const p = draw(hat('mid'), actions);
    p.click(equip(p));
    expect(actions.equip).toHaveBeenCalledWith('hat-1', null);
    expect(byClass(p.root, 'equip-view')).toHaveLength(0);
  });

  it('cannot take the item off while its wearer is away, and says why', () => {
    const actions = actionsOf();
    const p = draw(hat('away'), actions);
    expect(equip(p).hasAttribute('disabled')).toBe(true);
    expect(visibleText(first(byClass(p.root, 'item-actions-note')))).toContain(
      'away is away on a trip',
    );
    p.click(equip(p));
    expect(actions.equip).not.toHaveBeenCalled();
  });

  it("opens the creature list in the drawer itself, in the item's place, never as a sheet over it", () => {
    const p = draw(hat(), actionsOf());
    p.click(equip(p));
    const view = first(byClass(p.root, 'equip-view'));
    expect(view.getAttribute('class')).toContain('pix-panel');
    expect(byRole(p.root, 'dialog')).toHaveLength(0);
    // The item card and its buttons are gone from view; Back is at the top left, then the list.
    expect(byClass(p.root, 'idc')).toHaveLength(0);
    expect(byClass(p.root, 'equip-trigger')).toHaveLength(0);
    const head = first(byClass(view, 'drill-head'));
    expect(visibleText(head)).toContain('‹ Back');
    expect(visibleText(head)).toContain('Equip on');
    expect(head.childNodes[0] && (head.childNodes[0] as FakeElement).localName).toBe('button');
    expect(first(byRole(view, 'listbox')).getAttribute('aria-label')).toBe('Your creatures');
  });

  it('lists who can wear it first (highest level first), then who cannot, each with a reason', () => {
    const p = draw(hat(), actionsOf());
    p.click(equip(p));
    const names = options(p).map((o) => visibleText(o));
    expect(names.map((n) => n.split('Lv')[0]?.replace(/, \w+$/, ''))).toEqual([
      'high',
      'mid',
      'away',
      'job',
      'low',
    ]);
    expect(names[2]).toContain('Away on a trip');
    expect(names[3]).toContain('On a job');
    // Busy reasons are the card's status badges; no Recommended tag in this list.
    const opts = options(p);
    expect(byClass(opts[2] as FakeElement, 'badge').map((b) => b.getAttribute('class'))).toEqual([
      expect.stringContaining('away'),
    ]);
    expect(byClass(opts[3] as FakeElement, 'badge').map((b) => b.getAttribute('class'))).toEqual([
      expect.stringContaining('busy'),
    ]);
    expect(byClass(opts[4] as FakeElement, 'badge')).toHaveLength(0);
    expect(byClass(p.root, 'suggest-mark')).toHaveLength(0);
    expect(names[4]).toContain('Needs level 5');
    expect(options(p).map((o) => o.getAttribute('aria-disabled'))).toEqual([
      'false',
      'false',
      'true',
      'true',
      'true',
    ]);
  });

  it('shows what a creature already wears in the slot as a tile at the right of its row, and nothing for an empty slot', () => {
    const worn = (
      id: string,
      slot: 'hat' | 'scarf',
      baseId: string,
      rarity: 'common' | 'rare',
    ) => ({
      id,
      baseId,
      slot,
      rarity,
      itemLevel: 9,
    });
    const wearing = [
      {
        ...high,
        gear: [worn('w1', 'hat', 'trail-cap', 'rare'), worn('w2', 'scarf', 'trail-cap', 'common')],
      },
      { ...mid, gear: [worn('w3', 'scarf', 'trail-cap', 'common')] },
      low,
      away,
      job,
    ];
    const p = draw(hat(), actionsOf(), false, wearing);
    p.click(equip(p));
    const tiles = (o: FakeElement): FakeElement[] => byClass(o, 'ro-worn');
    // High wears a Hat: one tile, last in the row, spoken as "Wearing ...". Its Scarf is a different slot.
    const highRow = optionOf(p, 'high');
    const [tile] = tiles(highRow);
    expect(tiles(highRow)).toHaveLength(1);
    expect(tile?.getAttribute('aria-label')).toBe('Wearing Trail Cap, item level 9, Rare');
    const worns = first(byClass(highRow, 'ro-worns'));
    expect((highRow.childNodes as FakeElement[]).at(-1)).toBe(worns);
    expect(worns.childNodes).toContain(tile);
    // Mid wears only a Scarf, so its Hat slot is empty: nothing is drawn.
    expect(tiles(optionOf(p, 'mid'))).toHaveLength(0);
    expect(tiles(optionOf(p, 'low'))).toHaveLength(0);
  });

  it('keeps the reason beside the tile for a creature that cannot take the item', () => {
    const busyWearer = {
      ...away,
      gear: [
        {
          id: 'w9',
          baseId: 'trail-cap',
          slot: 'hat' as const,
          rarity: 'common' as const,
          itemLevel: 4,
        },
      ],
    };
    const p = draw(hat(), actionsOf(), false, [high, busyWearer]);
    p.click(equip(p));
    const row = optionOf(p, 'away');
    expect(visibleText(row)).toContain('Away on a trip');
    expect(byClass(row, 'ro-worn')).toHaveLength(1);
  });

  it('shows the item itself on the creature that wears it now, next to "Wears it now"', () => {
    const wearer = {
      ...mid,
      gear: [
        {
          id: 'hat-1',
          baseId: 'trail-cap',
          slot: 'hat' as const,
          rarity: 'common' as const,
          itemLevel: 5,
        },
      ],
    };
    const p = draw(hat('mid'), actionsOf(), false, [high, wearer]);
    p.click(change(p));
    const row = optionOf(p, 'mid');
    expect(visibleText(row)).toContain('Wears it now');
    expect(first(byClass(row, 'ro-worn')).getAttribute('aria-label')).toContain(
      'Wearing Trail Cap',
    );
  });

  it('equips right away on a pick, with the item and the creature, and returns to the item', () => {
    const actions = actionsOf();
    const p = draw(hat(), actions);
    p.click(equip(p));
    p.click(optionOf(p, 'mid'));
    expect(actions.equip).toHaveBeenCalledWith('hat-1', 'mid');
    expect(byClass(p.root, 'equip-view')).toHaveLength(0);
    expect(byClass(p.root, 'idc')).toHaveLength(1);
  });

  it('asks for nothing when a creature that cannot wear it is tapped, and the list stays', () => {
    const actions = actionsOf();
    const p = draw(hat(), actions);
    p.click(equip(p));
    p.click(optionOf(p, 'low'));
    p.click(optionOf(p, 'away'));
    expect(actions.equip).not.toHaveBeenCalled();
    expect(byClass(p.root, 'equip-view')).toHaveLength(1);
  });

  it('offers Take off first for a worn item, then the wearer, and Take off asks for it with no creature', () => {
    const actions = actionsOf();
    const p = draw(hat('mid'), actions);
    p.click(change(p));
    const names = options(p).map((o) =>
      visibleText(o)
        .split('Lv')[0]
        ?.replace(/, \w+$/, ''),
    );
    expect(names.slice(0, 3)).toEqual(['Take off', 'mid', 'high']);
    expect(visibleText(options(p)[1] as FakeElement)).toContain('Wears it now');
    p.click(optionOf(p, 'Take off'));
    expect(actions.equip).toHaveBeenCalledWith('hat-1', null);
    expect(byClass(p.root, 'equip-view')).toHaveLength(0);
  });

  it('picking the creature that wears it already changes nothing and returns', () => {
    const actions = actionsOf();
    const p = draw(hat('mid'), actions);
    p.click(change(p));
    p.click(optionOf(p, 'mid'));
    expect(actions.equip).not.toHaveBeenCalled();
    expect(byClass(p.root, 'equip-view')).toHaveLength(0);
  });

  it('freezes every option when the wearer is away (the server refuses to move the item)', () => {
    const p = draw(hat('away'), actionsOf());
    p.click(change(p));
    expect(options(p).filter((o) => o.getAttribute('aria-disabled') === 'false')).toHaveLength(1);
    expect(visibleText(optionOf(p, 'Take off'))).toContain('away is away on a trip');
  });

  it('goes back to the item with the Back button, changing nothing', () => {
    const actions = actionsOf();
    const p = draw(hat(), actions);
    p.click(equip(p));
    p.click(first(byName(p.root, 'button', /^‹ Back/)));
    expect(byClass(p.root, 'equip-view')).toHaveLength(0);
    expect(byClass(p.root, 'idc')).toHaveLength(1);
    expect(actions.equip).not.toHaveBeenCalled();
    // The focus is back on the button that opened it.
    expect(equip(p).focused).toBeGreaterThan(0);
  });

  it('goes back on Escape, and the key does not reach the drawer behind it (it would close)', () => {
    const behind = vi.fn();
    page = createPage();
    const item = hat();
    page.draw(
      <div onKeyDown={behind}>
        <ItemDetail item={item} creatures={ROSTER} busy={false} actions={actionsOf()} />
      </div>,
    );
    page.click(equip(page));
    page.key(first(byClass(page.root, 'equip-view')), 'Escape');
    expect(byClass(page.root, 'equip-view')).toHaveLength(0);
    expect(byClass(page.root, 'idc')).toHaveLength(1);
    expect(behind).not.toHaveBeenCalled();
  });

  it('keeps Left and Right from reaching the drawer behind it (they would flip the item) and is no swipe area', () => {
    const behind = vi.fn();
    page = createPage();
    const item = hat();
    page.draw(
      <div onKeyDown={behind}>
        <ItemDetail item={item} creatures={ROSTER} busy={false} actions={actionsOf()} />
      </div>,
    );
    page.click(equip(page));
    const view = first(byClass(page.root, 'equip-view'));
    for (const key of ['ArrowLeft', 'ArrowRight']) page.key(view, key);
    expect(behind).not.toHaveBeenCalled();
    expect(view.getAttribute('data-no-flip')).toBe('');
  });

  it('tells the drawer while the list is shown, and when it is gone', () => {
    const told: boolean[] = [];
    page = createPage();
    const item = hat();
    page.draw(
      <ItemDetail
        item={item}
        creatures={ROSTER}
        busy={false}
        actions={actionsOf()}
        onDrill={(open) => told.push(open)}
      />,
    );
    page.click(equip(page));
    page.click(first(byName(page.root, 'button', /^‹ Back/)));
    expect(told).toEqual([false, true, false]);
  });
});

describe('the Dismantle button of the card', () => {
  const dismantleButton = (p: Page): FakeElement =>
    first(
      find(
        p.root,
        (e) =>
          e.localName === 'button' &&
          nameOf(e) === 'Dismantle' &&
          (e.getAttribute('class') ?? '').includes('danger'),
      ),
    );

  it('has no button on a plain card (the workbench)', () => {
    const p = draw(hat(), actionsOf());
    expect(byName(p.root, 'button', 'Dismantle')).toHaveLength(0);
    // Equip is still there; only the red Dismantle is left out.
    expect(byClass(p.root, 'item-dismantle')).toHaveLength(0);
  });

  it('is switched off while an action is running, and on for a worn item too', () => {
    const busy = draw(hat(), actionsOf(), true, ROSTER, () => undefined);
    expect(dismantleButton(busy).hasAttribute('disabled')).toBe(true);
    busy.unmount();
    page = null;
    const worn = draw(hat('mid'), actionsOf(), false, ROSTER, () => undefined);
    expect(dismantleButton(worn).hasAttribute('disabled')).toBe(false);
  });

  it('only asks the screen to open the flow: the card draws none of it', () => {
    const onDismantle = vi.fn();
    const p = draw(hat(), actionsOf(), false, ROSTER, onDismantle);
    p.click(dismantleButton(p));
    expect(onDismantle).toHaveBeenCalledTimes(1);
    expect(byClass(p.root, 'dismantle-wizard')).toHaveLength(0);
    expect(byClass(p.root, 'send-button')).toHaveLength(0);
  });

  it('takes the focus when it comes back from the flow', () => {
    const p = draw(hat(), actionsOf(), false, ROSTER, () => undefined, true);
    expect(dismantleButton(p).focused).toBeGreaterThan(0);
  });
});
