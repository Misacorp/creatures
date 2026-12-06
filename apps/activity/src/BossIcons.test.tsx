import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BossIconList } from './BossIcons';
import { PopoverHost } from './PopoverHost';
import { SUMMARY_CASES } from './workbench/raid-summary-data';
import { byClass, byRole, createPage, visibleText, FakeElement, type Page } from './test-dom';

let page: Page | null = null;
beforeEach(() => {
  // The little the fake DOM leaves out that a popover asks a browser for (its place on the page).
  vi.stubGlobal('window', {
    innerHeight: 800,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  Reflect.set(FakeElement.prototype, 'getBoundingClientRect', () => ({
    top: 0,
    left: 0,
    width: 10,
    height: 10,
  }));
});
afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
  Reflect.deleteProperty(FakeElement.prototype, 'getBoundingClientRect');
});

const sample = SUMMARY_CASES[0]?.input.boss ?? null;
if (sample === null || sample.turnOrder === null) throw new Error('missing sample boss');
const boss = { id: sample.id, turnOrder: sample.turnOrder, gimmicks: sample.gimmicks };

function draw(): Page {
  page = createPage();
  page.draw(
    <PopoverHost onOpenHowTo={() => undefined}>
      <BossIconList boss={boss} />
    </PopoverHost>,
  );
  return page;
}

describe('the boss icons', () => {
  it('are one icon for the turn order and one for each move, each a button', () => {
    const p = draw();
    const icons = byClass(p.root, 'boss-icon');
    expect(icons).toHaveLength(1 + boss.gimmicks.length);
    expect(icons.every((i) => i.localName === 'button')).toBe(true);
    expect(icons[0]?.getAttribute('aria-label')).toMatch(/^Turn order/);
    expect(byClass(p.root, 'boss-icons')[0]?.getAttribute('aria-label')).toBe(
      'How the boss fights',
    );
  });

  it('open a popover that explains the move when tapped', () => {
    const p = draw();
    const move = byClass(p.root, 'boss-icon')[1] as FakeElement;
    p.click(move);
    const dialog = byRole(p.root.parentNode ?? p.root, 'dialog')[0] as FakeElement;
    expect(dialog.getAttribute('aria-label')).toBe(
      visibleText(byClass(move, 'boss-icon-caption')[0] as FakeElement),
    );
    expect(visibleText(dialog).length).toBeGreaterThan(20);
  });

  it('draw each word of a move name in its own box, so a long word ends in an ellipsis and none breaks mid-word', () => {
    const p = draw();
    const captions = byClass(p.root, 'boss-icon-caption');
    expect(captions.length).toBeGreaterThan(0);
    for (const caption of captions) {
      const words = byClass(caption, 'boss-icon-word').map((w) => visibleText(w));
      expect(words.join(' ')).toBe(visibleText(caption));
    }
  });
});
