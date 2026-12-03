import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Creature } from '../api';
import { creatureV2 } from '../combat-v2-view';
import type { CardActions } from '../CreaturePage';
import {
  byClass,
  byRole,
  createPage,
  find,
  nameOf,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { CreatureStep } from '../valley/PaddockPanels';
import { CreaturePageStep } from './CreaturePageStep';
import { teamSample } from './team-sample';
import { withV2 } from './v2-sample';

/**
 * The creature's page as a step of a canvas drawer: its pickers open as further steps (never a sheet), Back goes from a picker to the
 * page and from the page to the drawer, and a picker step and the page never show two Backs.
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

const button = (root: FakeElement, name: RegExp): FakeElement =>
  first(find(root, (e) => e.localName === 'button' && name.test(nameOf(e))));

function isHidden(el: FakeElement): boolean {
  for (let node: FakeElement | null = el; node !== null; node = node.parentNode) {
    if (node.hasAttribute('hidden')) return true;
  }
  return false;
}

const shown = (root: FakeElement, cls: string): FakeElement[] =>
  byClass(root, cls).filter((e) => !isHidden(e));

function actionsWith(): CardActions {
  return {
    onEquip: vi.fn(() => Promise.resolve(true)),
    onRibbon: vi.fn(),
    onEvolve: vi.fn(),
    onRename: vi.fn(),
    onNote: vi.fn(),
    onLounge: vi.fn(),
    onSlotTalent: vi.fn(),
    onKnack: vi.fn(() => Promise.resolve('saved' as const)),
    onLearnTalentV2: vi.fn(),
    onSlotTalentV2: vi.fn(),
  };
}

function draw(Step: typeof CreaturePageStep = CreaturePageStep) {
  page = createPage();
  const scene = teamSample();
  const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
  const actions = actionsWith();
  const onBack = vi.fn();
  page.draw(
    <Step
      creature={creature}
      state={scene.state}
      gear={scene.gear}
      busy={false}
      actions={actions}
      onBack={onBack}
      onAnswerCatch={() => undefined}
    />,
  );
  return { p: page, actions, onBack };
}

describe('CreaturePageStep', () => {
  it('draws the page with its one head and Back, and no sheet', () => {
    const { p } = draw();
    expect(shown(p.root, 'creature-page')).toHaveLength(1);
    expect(shown(p.root, 'drill-back')).toHaveLength(1);
    expect(shown(p.root, 'drill-head')).toHaveLength(1);
    expect(byRole(p.root, 'dialog')).toHaveLength(0);
  });

  it('opens the gear, Talent and Knack pickers as steps, never as a sheet, with one Back', () => {
    const { p } = draw();
    for (const slot of [/^Hat:/, /^Talent slot 1: /, /^Knack: /]) {
      p.click(button(p.root, slot));
      expect(byRole(p.root, 'dialog')).toHaveLength(0);
      expect(byClass(p.root, 'drawer-head')).toHaveLength(0);
      // The page's head goes with the card, so the step's head is the only one (no stacked Backs).
      expect(shown(p.root, 'drill-back')).toHaveLength(1);
      expect(shown(p.root, 'drill-head')).toHaveLength(1);
      p.click(first(shown(p.root, 'drill-back')));
      expect(shown(p.root, 'drill-back')).toHaveLength(1);
      expect(visibleText(first(shown(p.root, 'drill-head')))).toContain('Creature');
    }
  });

  it('Back goes from a picker to the page, then from the page to the drawer', () => {
    const { p, onBack } = draw();
    p.click(button(p.root, /^Knack: /));
    p.click(first(shown(p.root, 'drill-back')));
    expect(onBack).not.toHaveBeenCalled();
    p.click(first(shown(p.root, 'drill-back')));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('sends the Knack with the context "page"', async () => {
    const { p, actions } = draw();
    p.click(button(p.root, /^Knack: /));
    const other = creatureV2(
      withV2(teamSample().team[0] as Creature, { knack: 0, learned: [0, 1] }),
    )?.knownKnacks[1];
    if (other === undefined) throw new Error('two Knacks');
    p.click(button(p.root, new RegExp(other.name)));
    expect(actions.onKnack).toHaveBeenCalledWith(expect.anything(), other.id, 'page');
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it('names where Back really goes: the creature card of the drawer, never the creature itself', () => {
    const { p } = draw();
    const back = first(shown(p.root, 'drill-back'));
    expect(nameOf(back)).toBe("‹ Back to the creature's card");
  });

  it("as a drawer's first step draws no head of its own: the drawer's title and X are the head", () => {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    page.draw(
      <CreaturePageStep
        creature={creature}
        state={scene.state}
        gear={scene.gear}
        busy={false}
        actions={actionsWith()}
        onBack={() => undefined}
        onAnswerCatch={() => undefined}
        hideBack
      />,
    );
    expect(shown(page.root, 'drill-head')).toHaveLength(0);
    expect(shown(page.root, 'drill-back')).toHaveLength(0);
    expect(shown(page.root, 'cp-flip-row')).toHaveLength(0);
  });

  it('is what the Paddock imports as CreatureStep', () => {
    expect(CreatureStep).toBe(CreaturePageStep);
  });
});
