/**
 * The optional parts of the canvas shell that the House and the raid build on: a tool grid, a notice line, plates that show on a look
 * or are clamped into a box, and the 44 px hit box of every target.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byClass, byName, createPage, type FakeElement, type Page } from '../test-dom';
import { CanvasTarget, CanvasTools, PlaceCanvas, type CanvasToolSpec } from './PlaceCanvas';
import { sceneGeometry } from './SceneFrame';

let page: Page | null = null;
afterEach(() => {
  vi.stubGlobal('document', {
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  page?.unmount();
  vi.unstubAllGlobals();
  page = null;
});

describe('CanvasTools grid', () => {
  const six: CanvasToolSpec[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
    id,
    name: `Tool ${id}. Open`,
    picture: <span>pic</span>,
    label: id,
    expanded: false,
    onOpen: () => undefined,
  }));

  it('lays tools out in rows of `columns` (three by default)', () => {
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={six} layout="grid" columns={2} />);
    const group = byClass(p.root, 'pc-tools')[0];
    expect(group?.getAttribute('class')).toMatch(/pc-tools-grid/);
    expect(group?.style.getPropertyValue('--tool-cols')).toBe('2');
    p.unmount();
    const q = createPage();
    page = q;
    q.draw(<CanvasTools tools={six} layout="grid" />);
    expect(byClass(q.root, 'pc-tools')[0]?.style.getPropertyValue('--tool-cols')).toBe('3');
    expect(byClass(q.root, 'vy-hatch')).toHaveLength(6);
  });
});

describe('CanvasTools overflow and the new dot', () => {
  const four: CanvasToolSpec[] = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    name: `Tool ${id}. Open`,
    picture: <span>pic</span>,
    label: id.toUpperCase(),
    expanded: false,
    onOpen: () => undefined,
  }));
  const names = (root: FakeElement) =>
    byClass(root, 'pc-tool').map((el) => el.getAttribute('aria-label'));

  it('draws every tool, with no More, when no overflow option is set', () => {
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={four} layout="column" />);
    expect(byClass(p.root, 'pc-tool')).toHaveLength(4);
    expect(byClass(p.root, 'pc-tool-more')).toHaveLength(0);
    expect(byClass(p.root, 'nav-pip')).toHaveLength(0);
  });

  it('draws every tool when `max` is as large as the tools, and without a layout to measure', () => {
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={four} layout="column" max={4} overflow="more" />);
    expect(byClass(p.root, 'pc-tool')).toHaveLength(4);
    expect(byClass(p.root, 'pc-tool-more')).toHaveLength(0);
  });

  it('puts the tools beyond `max` behind a More tool that counts as one of the buttons', () => {
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={four} layout="row" max={3} />);
    expect(names(p.root)).toEqual(['Tool a. Open', 'Tool b. Open', 'More tools']);
    expect(byClass(p.root, 'pc-tool-more')).toHaveLength(1);
    expect(byClass(p.root, 'cv-plate').map((x) => x.textContent)).toEqual(['A', 'B', 'More']);
    // the hidden ones are in the popover only once it is open
    expect(byClass(p.root, 'pc-more-row')).toHaveLength(0);
  });

  it('shows the nav pip on a new tool, and says so in its spoken name', () => {
    const marked = four.map((t) => (t.id === 'd' ? { ...t, isNew: true } : t));
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={marked} layout="column" />);
    expect(byClass(p.root, 'nav-pip')).toHaveLength(1);
    expect(names(p.root)[3]).toBe('Tool d. Open, new');
    expect(names(p.root)[0]).toBe('Tool a. Open');
  });
});

describe('the notice line', () => {
  it('is a line beside the error, with an X only when the place can clear it', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const p = createPage();
    page = p;
    p.draw(
      <PlaceCanvas
        label="Test"
        scene={<p>the scene</p>}
        left={null}
        right={null}
        below={<p>the tray</p>}
        notice="Saved."
        onDismissNotice={() => undefined}
      />,
    );
    expect(byClass(p.root, 'pc-notice')[0]?.textContent).toMatch(/Saved/);
    expect(byName(p.root, 'button', /Dismiss/)).toHaveLength(1);
    p.unmount();
    const q = createPage();
    page = q;
    q.draw(<PlaceCanvas label="Test" scene={<p>s</p>} left={null} right={null} notice={null} />);
    expect(byClass(q.root, 'pc-notice')).toHaveLength(0);
  });
});

describe('CanvasTarget plates: on a look, clamped', () => {
  const g = sceneGeometry(390, 640, 2);
  const draw1 = (extra: Partial<Parameters<typeof CanvasTarget>[0]>): Page => {
    const p = createPage();
    page = p;
    p.draw(
      <CanvasTarget
        g={g}
        x={4}
        y={20}
        w={16}
        h={16}
        label="Workbench"
        plate="Workbench"
        onClick={() => undefined}
        {...extra}
      />,
    );
    return p;
  };

  it('shows its plate always by default, and only on a look with plateShow="onLook"', () => {
    expect(byClass(draw1({}).root, 'cv-plate')[0]?.getAttribute('data-on-look')).toBeNull();
    page?.unmount();
    const p = draw1({ plateShow: 'onLook' });
    expect(byClass(p.root, 'cv-plate')[0]?.getAttribute('data-on-look')).toBe('yes');
  });

  it('moves a plate that would be cut into the box, and hides one that cannot fit', () => {
    const moved = draw1({ plateClamp: { x: 0, y: 0, w: 120, h: 100 } });
    const plate = byClass(moved.root, 'cv-plate')[0];
    expect(Number.parseFloat(plate?.style.getPropertyValue('--plate-dx') ?? '')).toBeGreaterThan(0);
    expect(plate?.getAttribute('data-clipped')).toBeNull();
    page?.unmount();
    const hidden = draw1({ plateClamp: { x: 0, y: 0, w: 20, h: 100 } });
    expect(byClass(hidden.root, 'cv-plate')[0]?.getAttribute('data-clipped')).toBe('yes');
    page?.unmount();
    const unclamped = draw1({});
    expect(byClass(unclamped.root, 'cv-plate')[0]?.style.getPropertyValue('--plate-dx')).toBe(
      '0px',
    );
  });
});

describe('the hit box of a target (canvas.css)', () => {
  const css = readFileSync(new URL('../styles/views/canvas.css', import.meta.url), 'utf8');
  it('is padded to at least 44 x 44 CSS px, centred sideways and growing up from the art’s bottom edge, whatever the scale', () => {
    const rule = /button\.cv-target::before\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/width:\s*max\(100%,\s*44px\)/);
    expect(rule).toMatch(/height:\s*max\(100%,\s*44px\)/);
    expect(rule).toMatch(/bottom:\s*0/);
    expect(rule).toMatch(/left:\s*50%/);
    expect(rule).toMatch(/translateX\(-50%\)/);
    // A 16 scene-pixel target at scale 2 is 32 CSS px: the pad makes its hit box 44.
    const hit = (scenePx: number, s: number): number => Math.max(scenePx * s, 44);
    expect(hit(16, 2)).toBe(44);
    expect(hit(24, 4)).toBe(96);
  });
});
