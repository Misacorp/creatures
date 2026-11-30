/**
 * The Cave's drawers open their second layer as a step with Back, never as a sheet or a drawer over the drawer
 * (`docs/design/ux-patterns.md`, "A place is a canvas"): the camp's "who comes in", a keepsake in the Pack, the depth list at the cave
 * mouth. The old dungeon page keeps its sheet, drawer and dropdown.
 */
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DepthPicker } from '../DepthPicker';
import { DungeonCamp } from '../DungeonCamp';
import { RunKeepsakes } from '../DungeonRunStrip';
import { sampleStateCamp } from '../dungeon-path-samples';
import type { DungeonKeepsakeView, DungeonRunState } from '../dungeon-types';
import { byClass, byName, createPage, FakeElement, visibleText, type Page } from '../test-dom';
import { caveSample, type CaveSample, type CaveState } from '../workbench/cave-canvas-sample';
import { CaveCanvas } from './CaveCanvas';

let page: Page | null = null;
const noop = (): void => undefined;

beforeEach(() => {
  Reflect.set(globalThis, 'window', {
    innerHeight: 800,
    addEventListener: noop,
    removeEventListener: noop,
  });
  Reflect.set(globalThis, 'requestAnimationFrame', (cb: (t: number) => void) =>
    setTimeout(() => {
      cb(Date.now());
    }, 16),
  );
  Reflect.set(globalThis, 'cancelAnimationFrame', (id: number) => {
    clearTimeout(id);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  Reflect.set(FakeElement.prototype, 'getBoundingClientRect', () => ({ top: 0 }));
  Reflect.set(FakeElement.prototype, 'querySelectorAll', () => []);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem: () => undefined },
  });
});

afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, 'window');
  Reflect.deleteProperty(globalThis, 'requestAnimationFrame');
  Reflect.deleteProperty(globalThis, 'cancelAnimationFrame');
  Reflect.deleteProperty(globalThis, 'localStorage');
  Reflect.deleteProperty(FakeElement.prototype, 'getBoundingClientRect');
  Reflect.deleteProperty(FakeElement.prototype, 'querySelectorAll');
});

const button = (root: FakeElement, name: RegExp | string): FakeElement => {
  const found = byName(root, 'button', name)[0];
  if (found === undefined) throw new Error(`no button ${String(name)}`);
  return found;
};

const first = (root: FakeElement, cls: string): FakeElement => {
  const found = byClass(root, cls)[0];
  if (found === undefined) throw new Error(`no .${cls}`);
  return found;
};

const click = async (p: Page, el: FakeElement): Promise<void> => {
  await act(async () => {
    p.click(el);
    await Promise.resolve();
  });
};

/** No layer over the drawer: no `ui/Drawer`, no pick sheet, no dropdown. */
const noLayers = (p: Page): void => {
  expect(byClass(p.root, 'drawer-layer')).toHaveLength(0);
  expect(byClass(p.root, 'drawer-panel')).toHaveLength(0);
  expect(byClass(p.root, 'pick-sheet')).toHaveLength(0);
  expect(byClass(p.root, 'drop-list')).toHaveLength(0);
};

function drawCave(sample: CaveSample): Page {
  const p = createPage();
  page = p;
  Reflect.set(p.document, 'addEventListener', noop);
  Reflect.set(p.document, 'removeEventListener', noop);
  p.draw(
    <CaveCanvas
      today={sample.today}
      offset={0}
      view={sample.view}
      creatures={sample.creatures}
      busy={false}
      error={null}
      bait={100}
      treatsOff={false}
      draft={sample.draft ?? [null, null, null]}
      onDraftChange={noop}
      onEnter={noop}
      onAct={noop}
      onFightDone={noop}
      onPlaybackDone={noop}
      onWatch={noop}
      onRetry={noop}
      onSeeLast={noop}
      configure={sample.configure}
      trayInput={{ trips: [], jobs: null, now: 0 }}
      {...(sample.start === undefined ? {} : { start: sample.start })}
    />,
  );
  return p;
}

const sampleWith = (state: CaveState, start: NonNullable<CaveSample['start']>): CaveSample => ({
  ...caveSample(state),
  start,
});

describe('the camp drawer', () => {
  it('who comes in is a step with Back, and the pick goes on to who goes home', async () => {
    const p = drawCave(sampleWith('camp', { right: { kind: 'camp' } }));
    // The wizard's head is on the first step too (its Back leaves the drawer).
    expect(byClass(p.root, 'drill-head')).toHaveLength(1);
    await click(p, button(p.root, /Swap/));
    expect(visibleText(p.root)).toMatch(/Choose who comes in/);
    noLayers(p);
    await click(p, button(p.root, /^‹ Back/));
    expect(visibleText(p.root)).toMatch(/Pick one/);
    expect(visibleText(p.root)).not.toMatch(/Choose who comes in/);
    await click(p, button(p.root, /Swap/));
    await click(p, first(p.root, 'roster-option'));
    expect(visibleText(p.root)).toMatch(/Who goes home/);
    noLayers(p);
    // Back from there returns to the list, not the choices.
    await click(p, button(p.root, /^‹ Back/));
    expect(visibleText(p.root)).toMatch(/Choose who comes in/);
  });

  it('the old page keeps its picker sheet and has no wizard head on the choices', async () => {
    const run = sampleStateCamp() as DungeonRunState;
    if (run.pending?.kind !== 'camp') throw new Error('no camp');
    const p = createPage();
    page = p;
    p.draw(
      <DungeonCamp
        team={run.team}
        pack={run.pack}
        camp={run.pending}
        creatures={caveSample('camp').creatures}
        busy={false}
        onAct={noop}
      />,
    );
    expect(byClass(p.root, 'drill-head')).toHaveLength(0);
    await click(p, button(p.root, /Swap/));
    // The picker is the sheet over the card, as before: no step, no wizard head.
    expect(visibleText(p.root)).toMatch(/Choose who comes in/);
    expect(byClass(p.root, 'drill-head')).toHaveLength(0);
  });
});

describe('the Pack drawer', () => {
  it('a keepsake opens as a step with Back, not a drawer', async () => {
    const sample = caveSample('pack drawer');
    if (sample.view.kind !== 'run') throw new Error('no run');
    const keepsake = {
      id: 'lucky-coin',
      name: 'Lucky Coin',
      description: 'A coin that helps.',
    } as DungeonKeepsakeView;
    sample.view = { kind: 'run', state: { ...sample.view.state, keepsakes: [keepsake] } };
    const p = drawCave(sample);
    await click(p, first(p.root, 'run-keepsake'));
    noLayers(p);
    expect(visibleText(p.root)).toMatch(/A coin that helps/);
    expect(visibleText(p.root)).toMatch(/Only for this run/);
    await click(p, button(p.root, /^‹ Back/));
    expect(visibleText(p.root)).not.toMatch(/Only for this run/);
    expect(byClass(p.root, 'run-keepsake')).toHaveLength(1);
  });

  it('the page keeps its drawer; a host takes the tap itself', async () => {
    const keepsake = { id: 'k', name: 'Lucky Coin', description: 'x' } as DungeonKeepsakeView;
    const opened: string[] = [];
    const p = createPage();
    page = p;
    p.draw(
      <RunKeepsakes
        keepsakes={[keepsake]}
        onOpen={(k) => {
          opened.push(k.id);
        }}
      />,
    );
    await click(p, button(p.root, /Lucky Coin/));
    expect(opened).toEqual(['k']);
    expect(byClass(p.root, 'drawer-layer')).toHaveLength(0);
  });
});

describe('the depth pick', () => {
  it('opens as a step of the cave mouth drawer, and a pick goes back to it', async () => {
    const p = drawCave(sampleWith('before a run', { right: { kind: 'enter' } }));
    await click(p, first(p.root, 'depth-trigger'));
    noLayers(p);
    expect(byClass(p.root, 'depth-list')).toHaveLength(1);
    await click(p, button(p.root, /^‹ Back/));
    expect(byClass(p.root, 'depth-list')).toHaveLength(0);
    await click(p, first(p.root, 'depth-trigger'));
    const options = byClass(p.root, 'depth-option');
    const last = options[options.length - 1];
    if (last === undefined) throw new Error('no depths');
    await click(p, last);
    expect(byClass(p.root, 'depth-list')).toHaveLength(0);
    expect(byClass(p.root, 'depth-trigger')).toHaveLength(1);
  });

  it('the page keeps its dropdown', async () => {
    const p = createPage();
    page = p;
    p.draw(<DepthPicker own={4} picked={4} onPick={noop} />);
    await click(p, first(p.root, 'depth-trigger'));
    expect(byClass(p.root, 'depth-list')).toHaveLength(1);
  });
});
