import { afterEach, describe, expect, it, vi } from 'vitest';
import { flipOver } from '../ui/flip-logic';
import { byClass, byName, createPage, visibleText, type FakeElement, type Page } from '../test-dom';
import { ItemStep } from './PanelStep';

/**
 * One head per step (UX audit CG04): an item's card as a step has one head row, Back at the left with the step's name and the flip
 * arrows at the right; no second row of controls under it. The card's actions are the step's pinned footer.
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

const NAMES = ['Ash', 'Bram', 'Cindle'];

function flip(picks: string[] = []) {
  const f = flipOver({
    list: NAMES,
    at: 1,
    noun: 'item',
    nameOf: (n) => n,
    pick: (n) => {
      picks.push(n);
    },
  });
  if (f === undefined) throw new Error('no flip');
  return f;
}

describe('ItemStep', () => {
  it('has one head: Back, the step name and the flip arrows in the same row, none under it', () => {
    page = createPage();
    const onBack = vi.fn();
    page.draw(
      <ItemStep flip={flip()} onBack={onBack}>
        <p class="card">the card</p>
      </ItemStep>,
    );
    const heads = byClass(page.root, 'drill-head');
    expect(heads).toHaveLength(1);
    const head = first(heads);
    expect(visibleText(first(byClass(head, 'drill-title')))).toBe('Item');
    // Marked as a step's own head: only such a head takes the panel's title row's place (canvas.css).
    expect(head.getAttribute('data-step-head')).toBe('yes');
    const end = first(byClass(head, 'drill-head-end'));
    expect(byClass(end, 'flip-nav-compact')).toHaveLength(1);
    expect(byName(end, 'button', 'Previous item: Ash')).toHaveLength(1);
    expect(byName(end, 'button', 'Next item: Cindle')).toHaveLength(1);
    expect(visibleText(first(byClass(end, 'flip-count')))).toBe('2 / 3');
    // No separate row of arrows anywhere else.
    expect(byClass(page.root, 'flip-nav')).toHaveLength(1);
    page.click(first(byName(head, 'button', /Back/)));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('leaves the head out when asked (a view of the card draws its own), and the arrows keys still flip', () => {
    page = createPage();
    const picks: string[] = [];
    page.draw(
      <ItemStep flip={flip(picks)} onBack={() => undefined} showHeader={false}>
        <p class="card">the card</p>
      </ItemStep>,
    );
    expect(byClass(page.root, 'drill-head')).toHaveLength(0);
    expect(byClass(page.root, 'flip-nav')).toHaveLength(0);
    page.key(first(byClass(page.root, 'ps-step')), 'ArrowRight');
    expect(picks).toEqual(['Cindle']);
  });

  it('has no arrows for one item', () => {
    page = createPage();
    page.draw(
      <ItemStep onBack={() => undefined}>
        <p class="card">the card</p>
      </ItemStep>,
    );
    expect(byClass(page.root, 'drill-head')).toHaveLength(1);
    expect(byClass(page.root, 'drill-head-end')).toHaveLength(0);
  });

  it('pins the card’s actions in the footer under the scrolling step', () => {
    page = createPage();
    page.draw(
      <ItemStep onBack={() => undefined} footer={<button type="button">Equip</button>}>
        <p class="card">the card</p>
      </ItemStep>,
    );
    const foot = first(byClass(page.root, 'pc-foot'));
    expect(visibleText(foot)).toBe('Equip');
    expect(first(byClass(page.root, 'pc-scroll')).contains(foot)).toBe(false);
  });
});
