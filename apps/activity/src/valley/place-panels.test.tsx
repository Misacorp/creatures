/** The drawers the places share (`place-panels.tsx`): the helper's seat, the project board, one creature. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PopoverHost } from '../PopoverHost';
import { byClass, byRole, createPage, visibleText, type Page } from '../test-dom';
import { homeInput } from '../workbench/home-sample';
import { HelperPanel as FromBonfire } from './BonfirePanels';
import { NO_TAG_STATE } from './CreatureSummary';
import { sampleCommons, withCommons } from './commons-sample';
import { CreatureDrawer, HelperPanel, projectBoardPanel } from './place-panels';
import { sampleValley } from './signpost-sample';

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

const free = homeInput('busy', true).creatures.map((c) => ({ ...c, busy: null, away: false }));
const [first] = free;
if (first === undefined) throw new Error('fixture');
const visit = withCommons(sampleValley(free, []), sampleCommons());
const commons = {
  give: () => Promise.resolve(true),
  post: () => Promise.resolve(true),
};

describe('HelperPanel', () => {
  it('is still found in BonfirePanels', () => {
    expect(FromBonfire).toBe(HelperPanel);
  });

  it('asks its question and lists the creatures; a tap posts one at the place and closes', async () => {
    const posts: { place: string; id: string | null }[] = [];
    let closed = 0;
    const p = createPage();
    page = p;
    p.draw(
      <PopoverHost onOpenHowTo={() => undefined}>
        <HelperPanel
          visit={visit}
          creatures={free}
          helper={{
            creatureId: null,
            actions: {
              ...commons,
              post: (place, id) => {
                posts.push({ place, id });
                return Promise.resolve(true);
              },
            },
          }}
          onClose={() => {
            closed += 1;
          }}
          place="market"
          title="Who helps build the Market?"
          backLabel="to the Market"
        />
      </PopoverHost>,
    );
    expect(visibleText(p.root)).toMatch(/Who helps build the Market/);
    const row = byRole(p.root, 'option')[1];
    if (row === undefined) throw new Error('no creature row');
    p.click(row);
    await Promise.resolve();
    await Promise.resolve();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.place).toBe('market');
    expect(closed).toBe(1);
  });
});

describe('projectBoardPanel', () => {
  const panel = (place: string, intro?: string) =>
    projectBoardPanel(place, {
      visit,
      creatures: free,
      acorns: 100,
      busy: false,
      commons,
      from: null,
      onClose: () => undefined,
      ...(intro === undefined ? {} : { intro: <p class="sp-note">{intro}</p> }),
    });

  it('is the left drawer’s "Project board", given back to its opener, closing as asked', () => {
    let closed = 0;
    const made = projectBoardPanel('paddock', {
      visit,
      creatures: free,
      acorns: 100,
      busy: false,
      commons,
      from: null,
      onClose: () => {
        closed += 1;
      },
    });
    expect(made.title).toBe('Project board');
    expect(made.returnFocusTo).toBeNull();
    made.onClose();
    expect(closed).toBe(1);
  });

  it('draws the board for the place, with the intro line above it', () => {
    const p = createPage();
    page = p;
    p.draw(
      <PopoverHost onOpenHowTo={() => undefined}>
        {panel('bonfire', 'The fire burns.').children}
      </PopoverHost>,
    );
    expect(byClass(p.root, 'pc-body')).toHaveLength(1);
    expect(byClass(p.root, 'fc-hub')).toHaveLength(1);
    expect(visibleText(p.root)).toMatch(/The fire burns/);
  });

  it('draws nothing of the board when the place has no project on offer', () => {
    const none = projectBoardPanel('bonfire', {
      visit,
      creatures: free,
      acorns: 0,
      busy: false,
      commons: undefined,
      from: null,
      onClose: () => undefined,
    });
    const p = createPage();
    page = p;
    p.draw(<PopoverHost onOpenHowTo={() => undefined}>{none.children}</PopoverHost>);
    expect(byClass(p.root, 'pc-body')).toHaveLength(1);
  });
});

describe('CreatureDrawer', () => {
  it('sums the creature up with what it does, and pins the footer under it', () => {
    const p = createPage();
    page = p;
    p.draw(
      <CreatureDrawer
        creature={first}
        state={NO_TAG_STATE}
        doing="Resting at the fire"
        gain="+25 XP this visit"
        footer={<button type="button">Help build</button>}
      >
        <p class="sp-note">A note.</p>
      </CreatureDrawer>,
    );
    expect(visibleText(p.root)).toMatch(/Resting at the fire/);
    expect(visibleText(p.root)).toMatch(/\+25 XP this visit/);
    expect(visibleText(p.root)).toMatch(/A note\./);
    expect(byClass(p.root, 'pc-foot')[0]?.textContent).toBe('Help build');
  });

  it('has no footer without one', () => {
    const p = createPage();
    page = p;
    p.draw(<CreatureDrawer creature={first} state={NO_TAG_STATE} doing="At home" />);
    expect(byClass(p.root, 'pc-foot')).toHaveLength(0);
  });
});
