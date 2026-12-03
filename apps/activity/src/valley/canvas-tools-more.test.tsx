/**
 * The "More" tool of `CanvasTools`: the tools that do not fit the edge go behind it, in the game's popover. The popover itself is drawn
 * by `ui/Popover` (placed from real boxes, so a browser test covers it); here it is a plain box, to test what goes in it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byClass, createPage, type FakeElement, type Page } from '../test-dom';
import { CanvasTools, PanelOpenContext, type CanvasToolSpec, type Opener } from './PlaceCanvas';

vi.mock('../ui/Popover', () => ({
  Popover: ({ children, label }: { children: preact.ComponentChildren; label: string }) => (
    <div class="popover" role="dialog" aria-label={label}>
      {children}
    </div>
  ),
  popupProps: (open: boolean) => ({ 'aria-haspopup': 'dialog', 'aria-expanded': open }),
}));

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const four: CanvasToolSpec[] = ['a', 'b', 'c', 'd'].map((id) => ({
  id,
  name: `Tool ${id}. Open`,
  picture: <span>pic</span>,
  label: id.toUpperCase(),
  expanded: false,
  onOpen: () => undefined,
}));
const labels = (root: FakeElement, cls: string) =>
  byClass(root, cls).map((el) => el.getAttribute('aria-label'));

describe('the More tool', () => {
  it('opens the hidden tools, and a pick opens that tool and closes the menu', () => {
    const log: string[] = [];
    const tools = four.map((t) => ({ ...t, onOpen: () => log.push(t.id) }));
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={tools} layout="column" max={2} />);
    const more = byClass(p.root, 'pc-tool-more')[0];
    if (more === undefined) throw new Error('no More tool');
    expect(more.getAttribute('aria-haspopup')).toBe('dialog');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    p.click(more);
    expect(labels(p.root, 'pc-more-row')).toEqual(['Tool b. Open', 'Tool c. Open', 'Tool d. Open']);
    expect(byClass(p.root, 'pc-tool-more')[0]?.getAttribute('aria-expanded')).toBe('true');
    const second = byClass(p.root, 'pc-more-row')[1];
    if (second === undefined) throw new Error('no row');
    p.click(second);
    expect(log).toEqual(['c']);
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(0);
  });

  it('closes on a second tap of More', () => {
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={four} layout="row" max={3} />);
    const more = byClass(p.root, 'pc-tool-more')[0];
    if (more === undefined) throw new Error('no More tool');
    p.click(more);
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(2);
    p.click(byClass(p.root, 'pc-tool-more')[0] ?? more);
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(0);
  });

  it('wears the pip when a hidden tool is new, and shows it on that tool’s row', () => {
    const marked = four.map((t) => (t.id === 'd' ? { ...t, isNew: true } : t));
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={marked} layout="column" max={3} />);
    expect(byClass(p.root, 'nav-pip')).toHaveLength(1);
    expect(labels(p.root, 'pc-tool')).toEqual(['Tool a. Open', 'Tool b. Open', 'More tools, new']);
    const more = byClass(p.root, 'pc-tool-more')[0];
    if (more === undefined) throw new Error('no More tool');
    p.click(more);
    expect(labels(p.root, 'pc-more-row')).toEqual(['Tool c. Open', 'Tool d. Open, new']);
    // the pip on More and the one on the row
    expect(byClass(p.root, 'nav-pip')).toHaveLength(2);
  });

  it('adds the hidden tools’ counts to More', () => {
    const counted = four.map((t, i) => ({ ...t, count: i + 1 }));
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={counted} layout="column" max={3} />);
    // a: 1 and b: 2 stay on their own hatches; c: 3 and d: 4 are behind More
    expect(byClass(p.root, 'vy-hatch-count').map((x) => x.textContent)).toEqual(['1', '2', '7']);
  });

  it('shuts when a drawer opens over it', () => {
    const p = createPage();
    page = p;
    const draw = (open: boolean) =>
      p.draw(
        <PanelOpenContext.Provider value={open}>
          <CanvasTools tools={four} layout="column" max={2} />
        </PanelOpenContext.Provider>,
      );
    draw(false);
    const more = byClass(p.root, 'pc-tool-more')[0];
    if (more === undefined) throw new Error('no More tool');
    p.click(more);
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(3);
    draw(true);
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(0);
    expect(byClass(p.root, 'pc-tool-more')[0]?.getAttribute('aria-expanded')).toBe('false');
  });

  it('hands a keyboard pick’s opener (the More button, by keyboard) to the tool, so the focus has one owner', () => {
    const openers: Opener[] = [];
    const tools = four.map((t) => ({ ...t, onOpen: (o: Opener) => openers.push(o) }));
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={tools} layout="column" max={2} />);
    const more = byClass(p.root, 'pc-tool-more')[0];
    if (more === undefined) throw new Error('no More tool');
    p.click(more);
    const row = byClass(p.root, 'pc-more-row')[0];
    if (row === undefined) throw new Error('no row');
    row.focus();
    // Enter on a focused button is a click in a browser; the fake DOM does not do that itself.
    p.key(row, 'Enter');
    p.click(row);
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(0);
    expect(openers).toHaveLength(1);
    expect(openers[0]?.byKeyboard).toBe(true);
    expect(openers[0]?.el).toBe(byClass(p.root, 'pc-tool-more')[0]);
  });
});
