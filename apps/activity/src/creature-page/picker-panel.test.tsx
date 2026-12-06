import { afterEach, describe, expect, it } from 'vitest';
import { pageScene } from './sample';
import {
  byClass,
  byName,
  byRole,
  createPage,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { ItemPickerDrawer } from './ItemPicker';

/**
 * The item picker as a sheet (2026-10-18, reworked 2026-11-30): no Prev / Next row on the grid, no count over the
 * grid, and a tapped item opened as the one item card (`ItemStep`) with its actions pinned under it, Back returning to the grid.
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

function draw(picked: string): Page {
  page = createPage();
  const { creature, state, gear } = pageScene('level 15');
  page.draw(
    <ItemPickerDrawer
      open
      onClose={() => undefined}
      slot="hat"
      creature={creature}
      creatures={state.creatures}
      items={gear.items}
      onEquip={() => undefined}
      onTakeOff={() => undefined}
      initialPicked={picked}
      initialCompare={false}
    />,
  );
  return page;
}

describe('the item picker sheet', () => {
  it('has no arrows (the grid is how you move between items), and no count over the grid', () => {
    const p = draw('bag-hat-02');
    // No Prev / Next row: tapping in the grid is enough (2026-10-18).
    expect(byClass(p.root, 'flip-nav')).toHaveLength(0);
    expect(visibleText(p.root)).not.toMatch(/\d+ in the bag/);
  });

  it('with nothing to pick shows the empty slot and where a piece comes from, not a thin strip', () => {
    page = createPage();
    const { creature, state } = pageScene('level 15');
    page.draw(
      <ItemPickerDrawer
        open
        onClose={() => undefined}
        slot="scarf"
        creature={{ ...creature, gear: [] }}
        creatures={state.creatures}
        items={[]}
        onEquip={() => undefined}
        onTakeOff={() => undefined}
      />,
    );
    const empty = first(byClass(page.root, 'ip-empty'));
    expect(byClass(empty, 'empty-slot')).toHaveLength(1);
    expect(visibleText(empty)).toBe('No spare scarf.Craft one at the Workshop.');
    expect(byClass(page.root, 'item-grid')).toHaveLength(0);
  });

  it('sets the pixel font once on the card, whose actions are pinned in the step footer', () => {
    const p = draw('bag-hat-02');
    const card = first(byClass(p.root, 'pix-panel').filter((e) => byClass(e, 'idc').length > 0));
    expect(byClass(card, 'idc')).toHaveLength(1);
    expect(byClass(first(byClass(p.root, 'pc-foot')), 'ip-actions')).toHaveLength(1);
  });

  it('shows the reason an item cannot be worn in the footer, in the same place as Equip', () => {
    // The Thundercap is item level 16: the level 15 sample cannot wear it.
    const p = draw('bag-hat-16');
    const foot = first(byClass(p.root, 'pc-foot'));
    const reason = first(byClass(foot, 'ip-reason'));
    expect(visibleText(reason)).toBe('Needs Lv 16');
    expect(byName(foot, 'button', 'Equip')).toHaveLength(0);
    expect(first(byClass(foot, 'ip-actions')).childNodes).toContain(reason);
  });

  it('has no close button on the card: Back in the step head is the way back to the grid', () => {
    const p = draw('bag-hat-02');
    expect(byName(p.root, 'button', 'Close details')).toHaveLength(0);
    expect(byClass(p.root, 'ip-close')).toHaveLength(0);
    // The sheet itself keeps its one close button.
    expect(byName(p.root, 'button', 'Close')).toHaveLength(1);
  });

  it('goes back to the grid with the tile still marked and the focus on it, the sheet staying', () => {
    const p = draw('bag-hat-02');
    const tile = first(
      byClass(p.root, 'item-tile').filter((t) => t.getAttribute('aria-pressed') === 'true'),
    );
    p.click(first(byClass(p.root, 'drill-back')));
    expect(byClass(p.root, 'pc-foot')).toHaveLength(0);
    expect(byRole(p.root, 'dialog')).toHaveLength(1);
    expect(tile.getAttribute('aria-pressed')).toBe('false');
    expect(tile.getAttribute('class')).toContain('selected');
    expect(tile.focused).toBeGreaterThan(0);
    // A tap on any tile opens the card again.
    p.click(tile);
    expect(byClass(p.root, 'pc-foot')).toHaveLength(1);
  });

  it('a second tap on the same tile does nothing harmful: one card, the item still the one shown', () => {
    const p = draw('bag-hat-02');
    p.click(first(byClass(p.root, 'drill-back')));
    const tile = first(byClass(p.root, 'item-tile'));
    p.click(tile);
    p.click(tile);
    expect(byClass(p.root, 'idc')).toHaveLength(1);
    expect(byClass(p.root, 'pc-foot')).toHaveLength(1);
    expect(tile.getAttribute('aria-pressed')).toBe('true');
  });
});
