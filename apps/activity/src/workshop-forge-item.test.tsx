/**
 * The Forge's bag as a canvas panel, with an item's card as a step of it (UX audit CG04, CG07): one head per step (Back with the step's
 * name and the flip arrows in the same row), the "Equip on" list as the step's own head, and the card's actions pinned in the footer:
 * the gold Equip (Take off for a worn item) and, last, the red Dismantle. A phone has no `matchMedia` here, so the panel is a page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PopoverHost } from './PopoverHost';
import { GEAR_STATE, SAMPLE_GEAR } from './creature-card-sample';
import type { GearActions } from './gear-actions';
import { sampleValley } from './valley/signpost-sample';
import { withAnvils } from './valley/forge-sample';
import { trayStates } from './valley/tray-state';
import { homeInput } from './workbench/home-sample';
import { byClass, byName, createPage, visibleText, type FakeElement, type Page } from './test-dom';
import { Workshop } from './Workshop';

let page: Page | null = null;
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
});
afterEach(() => {
  vi.stubGlobal('document', {
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  page?.unmount();
  vi.unstubAllGlobals();
  page = null;
});

function first(list: FakeElement[]): FakeElement {
  const [el] = list;
  if (el === undefined) throw new Error('not found');
  return el;
}

const item = (baseId: string) => {
  const found = SAMPLE_GEAR.items.find((i) => i.baseId === baseId);
  if (found === undefined) throw new Error(`no ${baseId} in the sample bag`);
  return found;
};

const base = homeInput('busy', true);
const free = base.creatures.map((c) => ({ ...c, busy: null, away: false }));
const visit = withAnvils(sampleValley(free, []), []);

function draw(selectedId: string, equip = vi.fn(() => Promise.resolve(undefined))): Page {
  const actions = {
    equip,
    equipBest: () => Promise.resolve(undefined),
    checkDismantle: () => Promise.resolve({ locked: [] }),
    dismantlePile: () => Promise.resolve(undefined),
    dismissNotice: () => Promise.resolve(undefined),
    startJob: () => Promise.resolve(undefined),
    previewCraft: () => new Promise(() => undefined),
    previewDismantle: () => new Promise(() => undefined),
    claimJob: () => Promise.resolve(undefined),
  } as unknown as GearActions;
  const p = createPage();
  page = p;
  p.draw(
    <PopoverHost onOpenHowTo={() => undefined}>
      <Workshop
        state={{
          ...GEAR_STATE,
          creatures: GEAR_STATE.creatures.map((c) => ({ ...c, busy: null, away: false })),
        }}
        gear={SAMPLE_GEAR}
        failed={false}
        offset={0}
        busy={false}
        reveal={null}
        actions={actions}
        onRetry={() => undefined}
        onClaimed={() => undefined}
        onDismissReveal={() => undefined}
        initialSelectedId={selectedId}
        forge={{
          visit,
          trayInput: { trips: [], jobs: null, now: 0, ...trayStates(visit) },
          acorns: 500,
          actions: {
            post: () => Promise.resolve(true),
            buyAnvil: () => Promise.resolve(true),
            openCrate: () => Promise.resolve(null),
            buyKit: () => Promise.resolve(true),
            setKit: () => Promise.resolve(true),
            order: () => Promise.resolve(true),
          },
          onOpenPaddock: () => undefined,
          onOpenMarket: () => undefined,
          start: { bag: true },
          onLeave: () => undefined,
        }}
      />
    </PopoverHost>,
  );
  return p;
}

describe('an item of the Forge bag, as a step', () => {
  it('has one head (Back, the flip arrows, no title) and the gold Equip then the red Dismantle in the footer', () => {
    const p = draw(item('thundercap').id);
    const heads = byClass(p.root, 'drill-head');
    expect(heads).toHaveLength(1);
    // The card names the item: the head has no title of its own ("Item" said nothing).
    expect(byClass(first(heads), 'drill-title')).toHaveLength(0);
    expect(byClass(first(heads), 'flip-nav-compact')).toHaveLength(1);
    const foot = first(byClass(p.root, 'pc-foot'));
    const buttons = byName(foot, 'button', /./);
    expect(buttons.map((b) => visibleText(b))).toEqual(['Equip', 'Dismantle']);
    expect(buttons[0]?.getAttribute('class')).toContain('primary');
    expect(buttons[1]?.getAttribute('class')).toContain('danger');
    // One gold action in the step.
    expect(
      byClass(p.root, 'primary').filter((b) => !(b.getAttribute('class') ?? '').includes('pip')),
    ).toHaveLength(1);
  });

  it('shows only the Equip on list head while the list is open, then the card head again on Back', () => {
    const p = draw(item('thundercap').id);
    p.click(first(byClass(first(byClass(p.root, 'pc-foot')), 'item-equip')));
    const heads = byClass(p.root, 'drill-head');
    expect(heads).toHaveLength(1);
    expect(visibleText(first(heads))).toContain('Equip on');
    expect(byClass(p.root, 'equip-view')).toHaveLength(1);
    // No actions under a list; no flip arrows either.
    expect(byClass(p.root, 'pc-foot')).toHaveLength(0);
    expect(byClass(p.root, 'flip-nav')).toHaveLength(0);
    p.click(first(byName(first(heads), 'button', /Back/)));
    expect(byClass(p.root, 'drill-title')).toHaveLength(0);
    expect(visibleText(first(byClass(p.root, 'drill-head')))).not.toContain('Equip on');
    expect(byClass(p.root, 'pc-foot')).toHaveLength(1);
  });

  it('takes a worn item off from the footer without opening the list', () => {
    const equip = vi.fn(() => Promise.resolve(undefined));
    const crown = item('emberkeepers-crown');
    const p = draw(crown.id, equip);
    const foot = first(byClass(p.root, 'pc-foot'));
    expect(visibleText(first(byClass(foot, 'item-equip')))).toBe('Take off');
    p.click(first(byClass(foot, 'item-equip')));
    expect(equip).toHaveBeenCalledWith(crown.id, null);
    expect(byClass(p.root, 'equip-view')).toHaveLength(0);
  });
});
