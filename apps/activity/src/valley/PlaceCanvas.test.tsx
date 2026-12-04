/**
 * The canvas shell: a wide window has a left and a right drawer beside the scene, a phone has one full page and no drawer; targets are
 * real, named buttons. (The focus rule and Escape need a real browser: the valley e2e checks them.)
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byClass, byName, createPage, visibleText, FakeElement, type Page } from '../test-dom';
import {
  CanvasTarget,
  CanvasTools,
  PanelBody,
  PlaceCanvas,
  SeatTarget,
  clearCutPlates,
  panFor,
  plateIsCut,
  panWith,
  type CanvasPanel,
  type CanvasToolSpec,
} from './PlaceCanvas';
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

const panel = (title: string): CanvasPanel => ({
  title,
  onClose: () => undefined,
  children: <PanelBody>{`Inside ${title}`}</PanelBody>,
});

function draw(wide: boolean, left: CanvasPanel | null, right: CanvasPanel | null): Page {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const p = createPage();
  page = p;
  p.draw(<PlaceCanvas label="Test" scene={<p>the scene</p>} left={left} right={right} />);
  return p;
}

describe('PlaceCanvas', () => {
  it('wide: the left and the right drawer sit beside the scene, each with its own side, and there is no page', () => {
    const p = draw(true, panel('Bag'), panel('Anvil 1'));
    const sides = byClass(p.root, 'pc-side');
    expect(sides.map((s) => s.getAttribute('data-side')).sort()).toEqual(['left', 'right']);
    expect(byClass(p.root, 'pc-page')).toHaveLength(0);
    expect(visibleText(p.root)).toMatch(/the scene/);
  });

  it('a phone: no drawer; one page, the right one first, over a scene that stays mounted', () => {
    const p = draw(false, panel('Bag'), panel('Anvil 1'));
    expect(byClass(p.root, 'pc-side')).toHaveLength(0);
    const pages = byClass(p.root, 'pc-page');
    expect(pages).toHaveLength(1);
    expect(pages[0]?.getAttribute('data-side')).toBe('right');
    expect(byClass(p.root, 'pc-root')[0]?.getAttribute('data-page')).toBe('yes');
    expect(visibleText(p.root)).toMatch(/the scene/);
  });

  it('a phone: a close-only panel’s page has the drawer’s head, the title and an X (a Back goes only where keepBack says)', () => {
    const closeOnly: CanvasPanel = { ...panel('Anvil 1'), closeOnly: true };
    const p = draw(false, null, closeOnly);
    const head = byClass(p.root, 'pc-page-head')[0];
    expect(head).toBeDefined();
    expect(byClass(p.root, 'side-panel-close')).toHaveLength(1);
    expect(byClass(p.root, 'pc-page')[0]?.getAttribute('data-keepback')).toBeNull();
    p.unmount();
    const kept = draw(false, null, { ...closeOnly, keepBack: true });
    expect(byClass(kept.root, 'pc-page')[0]?.getAttribute('data-keepback')).toBe('yes');
  });

  it('a phone with only a left panel shows it as the page; none open shows no page', () => {
    const left = draw(false, panel('Bag'), null);
    expect(byClass(left.root, 'pc-page')[0]?.getAttribute('data-side')).toBe('left');
    left.unmount();
    const none = draw(false, null, null);
    expect(byClass(none.root, 'pc-page')).toHaveLength(0);
  });
});

describe('the scene under the drawers', () => {
  it('wide: the scene is the whole stage and the drawers lie over it, after it, so the scene is never squeezed', () => {
    const p = draw(true, panel('Bag'), panel('Anvil 1'));
    const stage = byClass(p.root, 'pc-stage')[0];
    const kids = (stage?.childNodes ?? []).map((c) =>
      c instanceof FakeElement ? (c.getAttribute('class') ?? '') : '',
    );
    expect(kids[0]).toContain('pc-main');
    expect(kids.slice(1).every((c) => c.includes('pc-side'))).toBe(true);
  });

  it('keeps a drawer first-step Back only when the panel asks (it goes to another panel)', () => {
    const keep: CanvasPanel = { ...panel('Order'), keepBack: true };
    const p = draw(true, null, keep);
    expect(byClass(p.root, 'pc-side')[0]?.getAttribute('data-keepback')).toBe('yes');
    p.unmount();
    const plain = draw(true, null, panel('Anvil 1'));
    expect(byClass(plain.root, 'pc-side')[0]?.getAttribute('data-keepback')).toBeNull();
  });

  it('pans only as far as it must to keep the clicked thing clear of a drawer, never when it already is', () => {
    // Clear span 0 to 700 (a 1100 wide stage with a right drawer of 400): in it, no pan.
    expect(panFor(100, 200, 0, 700)).toBe(0);
    // Under the right drawer: moves left until it is 12 px clear.
    expect(panFor(680, 760, 0, 700)).toBe(-(760 - 688));
    // Under the left drawer (clear from 384): moves right.
    expect(panFor(318, 382, 384, 1100)).toBe(384 + 12 - 318);
    // A thing that cannot fit leaves the scene where it is rather than pan the wrong way.
    expect(panFor(300, 900, 384, 700)).toBeLessThanOrEqual(0);
  });
});

describe('a group of targets (the builders corner)', () => {
  it('keeps the whole corner clear of a drawer that would half cover it, whatever opened the drawer', () => {
    // A 1100 wide stage with a right drawer of 384 (clear from 0 to 716); the corner spans 580 to 1060, a creature at 300 opened the drawer.
    const corner = { from: 580, to: 1060 };
    const creature = { from: 300, to: 380 };
    expect(panFor(creature.from, creature.to, 0, 716)).toBe(0);
    // What was clicked decides alone: the creature is clear, so the scene does not move for the corner.
    expect(panWith(creature, corner, 0, 716)).toBe(0);
    // Opened with nothing to follow (the tray, a drop): the corner alone is kept clear.
    expect(panWith(null, corner, 0, 716)).toBe(716 - 12 - 1060);
    // Already clear: no pan, and the scene never moves for a corner that is not there.
    expect(panWith(creature, { from: 100, to: 500 }, 0, 716)).toBe(0);
    expect(panWith(creature, null, 0, 716)).toBe(0);
    expect(panWith(null, null, 0, 716)).toBe(0);
  });

  it('keeps only what was clicked when the corner and it do not fit between the drawers', () => {
    // Both drawers open (clear from 384 to 716: 332 wide): the 480 wide corner cannot fit, so the clicked thing it is.
    const corner = { from: 580, to: 1060 };
    const helper = { from: 960, to: 1060 };
    expect(panWith(helper, corner, 384, 716)).toBe(panFor(helper.from, helper.to, 384, 716));
    expect(panWith(null, corner, 384, 716)).toBe(0);
  });

  it('is set on a target by `group`', () => {
    const p = createPage();
    page = p;
    const g = sceneGeometry(390, 640, 4);
    p.draw(
      <CanvasTarget
        g={g}
        x={4}
        y={4}
        w={16}
        h={16}
        label="Table"
        group="corner"
        onClick={() => undefined}
      />,
    );
    expect(byName(p.root, 'button', /^Table/)[0]?.getAttribute('data-pan-group')).toBe('corner');
  });
});

describe('plateIsCut', () => {
  it('is true only when the panned plate leaves the stage', () => {
    expect(plateIsCut({ from: 30, to: 90 }, 0, 900)).toBe(false);
    expect(plateIsCut({ from: 30, to: 90 }, -40, 900)).toBe(true);
    expect(plateIsCut({ from: 800, to: 860 }, 50, 900)).toBe(true);
    expect(plateIsCut({ from: 800, to: 860 }, 40, 900)).toBe(false);
  });
});

describe('clearCutPlates', () => {
  it('makes every plate the pan had cut whole again once no drawer is open', () => {
    const cut = new Set(['a', 'b']);
    const plate = (id: string) => ({
      removeAttribute: (name: string) => {
        if (name === 'data-cut') cut.delete(id);
      },
    });
    const root = { querySelectorAll: () => [plate('a'), plate('b')] } as unknown as ParentNode;
    clearCutPlates(root);
    expect(cut.size).toBe(0);
  });
});

describe('CanvasTarget', () => {
  it('draws its plate (the cue) as text under it, and no plate for a thing that has none', () => {
    const g = sceneGeometry(390, 640, 3);
    const p = createPage();
    page = p;
    p.draw(
      <>
        <CanvasTarget
          g={g}
          x={10}
          y={20}
          w={24}
          h={24}
          label="The plans"
          plate="Plans"
          onClick={() => undefined}
        />
        <CanvasTarget g={g} x={50} y={20} w={24} h={24} label="Hidden" onClick={() => undefined} />
      </>,
    );
    const plates = byClass(p.root, 'cv-plate');
    expect(plates).toHaveLength(1);
    expect(plates[0]?.textContent).toBe('Plans');
    expect(plates[0]?.getAttribute('aria-hidden')).toBe('true');
    // Beside its button, not inside it: the button's stacking level must not hold the plate under a neighbour's target.
    const button = byName(p.root, 'button', /^The plans/)[0];
    expect(plates[0]?.parentNode).toBe(button?.parentNode);
    expect(byClass(button as FakeElement, 'cv-plate')).toHaveLength(0);
  });

  it('is a real button with a name, clicks with its opener, and a slot is dashed', () => {
    const g = sceneGeometry(390, 640, 3);
    const opened: unknown[] = [];
    const p = createPage();
    page = p;
    p.draw(
      <>
        <CanvasTarget
          g={g}
          x={10}
          y={20}
          w={24}
          h={24}
          label="The bag. Open"
          onClick={(o) => opened.push(o)}
        />
        <CanvasTarget
          g={g}
          x={50}
          y={20}
          w={24}
          h={24}
          label="A new anvil. Buy it"
          slot
          onClick={() => undefined}
        />
      </>,
    );
    const bag = byName(p.root, 'button', /^The bag/)[0];
    if (bag === undefined) throw new Error('no bag');
    p.click(bag);
    expect(opened).toHaveLength(1);
    expect(byName(p.root, 'button', /A new anvil/)[0]?.getAttribute('class')).toMatch(/cv-slot/);
  });
});

describe('the error line', () => {
  const withError = (error: string | null | undefined, onDismissError?: () => void): Page => {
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
        {...(error === undefined ? {} : { error })}
        {...(onDismissError === undefined ? {} : { onDismissError })}
      />,
    );
    return p;
  };

  it('is a line in the flow just above the tray, text only', () => {
    const p = withError('Not enough Acorns.');
    const view = byClass(p.root, 'pc-view')[0];
    const kids = (view?.childNodes ?? []).map((c) =>
      c instanceof FakeElement ? (c.getAttribute('class') ?? '') : '',
    );
    expect(kids.slice(-2)).toEqual(['pc-error', 'pc-below']);
    expect(byClass(p.root, 'pc-error')[0]?.textContent).toMatch(/Not enough Acorns/);
  });

  it('is absent without an error, and has an X only when the place can clear it', () => {
    expect(byClass(withError(null).root, 'pc-error')).toHaveLength(0);
    page?.unmount();
    expect(byClass(withError(undefined).root, 'pc-error')).toHaveLength(0);
    page?.unmount();
    expect(byName(withError('No.').root, 'button', /Dismiss/)).toHaveLength(0);
    page?.unmount();
    expect(byName(withError('No.', () => undefined).root, 'button', /Dismiss/)).toHaveLength(1);
  });
});

describe('SeatTarget', () => {
  const g = sceneGeometry(390, 640, 3);
  const labels = { free: 'A seat: nobody. Choose', taken: 'Ember, level 4, sits. Show' };
  const draw1 = (
    occupied: boolean,
    over: string | null,
    onClick: (o: unknown) => void = () => undefined,
  ) => {
    const p = createPage();
    page = p;
    p.draw(
      <SeatTarget
        g={g}
        box={{ x: 10, y: 20, w: 16, h: 16 }}
        occupant={occupied ? { name: 'Ember', level: 4 } : undefined}
        emptyPlate="Seat"
        seat="seat-1"
        over={over}
        labels={labels}
        busy={false}
        onClick={onClick}
      />,
    );
    return p;
  };

  it('free: a dashed outline named for a free seat, with its plate, found by its seat id', () => {
    const p = draw1(false, null);
    const seat = byName(p.root, 'button', /^A seat: nobody/)[0];
    expect(seat?.getAttribute('class')).toMatch(/cv-slot/);
    expect(seat?.getAttribute('data-seat')).toBe('seat-1');
    expect(byClass(p.root, 'cv-plate')[0]?.textContent).toBe('Seat');
  });

  it('taken: the creature, its name and level on the plate, and not a slot', () => {
    const p = draw1(true, 'seat-1');
    const seat = byName(p.root, 'button', /^Ember, level 4/)[0];
    expect(seat?.getAttribute('class')).not.toMatch(/cv-slot/);
    expect(seat?.getAttribute('class')).toMatch(/cv-over/);
    expect(byClass(p.root, 'cv-plate')[0]?.textContent).toMatch(/Ember/);
  });

  it('is over only when the hand is over this seat, and clicks with its opener', () => {
    const clicks: unknown[] = [];
    const p = draw1(false, 'another', (o) => clicks.push(o));
    const seat = byName(p.root, 'button', /^A seat/)[0];
    expect(seat?.getAttribute('class')).not.toMatch(/cv-over/);
    if (seat === undefined) throw new Error('no seat');
    p.click(seat);
    expect(clicks).toHaveLength(1);
  });
});

describe('SeatTarget ground pieces', () => {
  const g = sceneGeometry(390, 640, 3);
  const labels = { free: 'A seat: nobody', taken: 'Ember, level 4' };
  const seat = (extra: { occupied?: boolean; marker?: 'seat' }): Page => {
    const p = createPage();
    page = p;
    p.draw(
      <SeatTarget
        g={g}
        box={{ x: 10, y: 20, w: 16, h: 16 }}
        occupant={extra.occupied === true ? { name: 'Ember', level: 4 } : undefined}
        emptyPlate="Seat"
        labels={labels}
        onClick={() => undefined}
        {...(extra.marker === undefined ? {} : { marker: extra.marker })}
      />,
    );
    return p;
  };

  it('a free seat with a marker lies on the ground as that marker, not as a dashed box, and keeps its plate', () => {
    const p = seat({ marker: 'seat' });
    expect(byClass(p.root, 'vy-spot-marker')).toHaveLength(1);
    expect(byName(p.root, 'button', /^A seat/)[0]?.getAttribute('class')).not.toMatch(/cv-slot/);
    expect(byClass(p.root, 'cv-plate')[0]?.textContent).toBe('Seat');
  });

  it('a free seat with no marker stays a dashed box with no marker art', () => {
    const p = seat({});
    expect(byClass(p.root, 'vy-spot-marker')).toHaveLength(0);
    expect(byName(p.root, 'button', /^A seat/)[0]?.getAttribute('class')).toMatch(/cv-slot/);
  });
});

describe('CanvasTools placement', () => {
  it('sits in the left corner by default and in the right one when asked', () => {
    const tool: CanvasToolSpec = {
      id: 'a',
      name: 'Last show. Open',
      picture: <span>pic</span>,
      label: 'Last show',
      expanded: false,
      onOpen: () => undefined,
    };
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={[tool]} layout="row" />);
    expect(byClass(p.root, 'pc-tools')[0]?.getAttribute('data-at')).toBeNull();
    p.unmount();
    const q = createPage();
    page = q;
    q.draw(<CanvasTools tools={[tool]} layout="column" at="end" />);
    expect(byClass(q.root, 'pc-tools')[0]?.getAttribute('data-at')).toBe('end');
  });
});

describe('CanvasTools', () => {
  const tools = (log: string[]): CanvasToolSpec[] => [
    {
      id: 'a',
      name: 'The packs: 2 full. Open',
      picture: <span>pic</span>,
      label: 'Packs',
      expanded: true,
      count: 2,
      onOpen: () => log.push('a'),
    },
    {
      id: 'b',
      name: 'The project board. Open',
      picture: <span>pic</span>,
      label: 'Board',
      expanded: false,
      onOpen: () => log.push('b'),
    },
  ];

  it('draws a hatch button with its cue for each tool, always data-no-pan, in a column or a row', () => {
    const log: string[] = [];
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={tools(log)} layout="column" label="The map" />);
    const group = byClass(p.root, 'pc-tools')[0];
    expect(group?.getAttribute('data-no-pan')).toBe('yes');
    expect(group?.getAttribute('class')).not.toMatch(/pc-tools-row/);
    expect(byClass(p.root, 'vy-hatch')).toHaveLength(2);
    expect(byClass(p.root, 'cv-plate').map((x) => x.textContent)).toEqual(['Packs', 'Board']);
    expect(byName(p.root, 'button', /packs/)[0]?.getAttribute('aria-expanded')).toBe('true');
    expect(byClass(p.root, 'vy-hatch-count').map((x) => x.textContent)).toEqual(['2']);
    p.unmount();
    const q = createPage();
    page = q;
    q.draw(<CanvasTools tools={tools(log)} layout="row" />);
    expect(byClass(q.root, 'pc-tools')[0]?.getAttribute('class')).toMatch(/pc-tools-row/);
  });

  it('a tap calls the tool with its opener', () => {
    const log: string[] = [];
    const p = createPage();
    page = p;
    p.draw(<CanvasTools tools={tools(log)} layout="column" />);
    const board = byName(p.root, 'button', /project board/)[0];
    if (board === undefined) throw new Error('no board');
    p.click(board);
    expect(log).toEqual(['b']);
  });
});
