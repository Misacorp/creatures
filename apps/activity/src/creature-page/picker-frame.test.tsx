import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Creature } from '../api';
import { creatureV2 } from '../combat-v2-view';
import { CreatureConfigurator, type ConfiguratorParts } from '../CreatureConfigurator';
import type { CardActions } from '../CreaturePage';
import {
  byClass,
  byName,
  byRole,
  createPage,
  find,
  nameOf,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { ForeignCreature } from './ForeignCreature';
import { TeamCreaturePanel } from './TeamCreaturePanel';
import { itemPickerSlot } from './ItemPicker';
import { knackSlot } from './KnackPicker';
import { SHEET_FRAME, stepFrame } from './picker-frame';
import { talentBookSlot } from './TalentBookDrawer';
import { talentBookV2Slot } from './TalentBookV2Drawer';
import { pageScene } from './sample';
import { teamSample } from './team-sample';
import { withV2 } from './v2-sample';

/**
 * The pickers' `host` (`docs/design/ux-patterns.md`, "A place is a canvas"): in a canvas drawer they open as steps of that drawer, with
 * Back, and never as a `ui/Drawer` sheet over it. The sheet host is what pages use and is covered by the pickers' own tests.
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

/** No sheet: the shared Drawer is a dialog with a `drawer-head`. */
function expectNoSheet(root: FakeElement): void {
  expect(byRole(root, 'dialog')).toHaveLength(0);
  expect(byClass(root, 'drawer-head')).toHaveLength(0);
}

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

describe('the item picker in a step frame', () => {
  function draw(onClose = vi.fn(), onEquip = vi.fn()) {
    page = createPage();
    const { creature, state, gear } = pageScene('level 15');
    page.draw(
      stepFrame().place(
        null,
        itemPickerSlot({
          onClose,
          slot: 'hat',
          creature,
          creatures: state.creatures,
          items: gear.items,
          onEquip,
          onTakeOff: () => undefined,
          initialCompare: false,
        }),
      ),
    );
    return { p: page, onClose, onEquip };
  }

  it('is the bag grid as a step with Back, and no sheet', () => {
    const { p } = draw();
    expectNoSheet(p.root);
    expect(byClass(p.root, 'item-tile').length).toBeGreaterThan(1);
    expect(byName(p.root, 'button', /Back/).length).toBeGreaterThan(0);
  });

  it('opens the tapped item as a card step with Equip pinned in the footer, and Back returns to the grid', () => {
    const { p, onEquip } = draw();
    const tile = first(byClass(p.root, 'item-tile').filter((t) => /Cap|hat/i.test(nameOf(t))));
    p.click(tile);
    expectNoSheet(p.root);
    // The card is in the step and its actions are in the panel's pinned footer.
    const foot = first(byClass(p.root, 'pc-foot'));
    expect(byClass(foot, 'ip-actions')).toHaveLength(1);
    expect(byClass(p.root, 'idc').length).toBeGreaterThan(0);
    // The old detail panel and its X are gone.
    expect(byName(p.root, 'button', 'Close details')).toHaveLength(0);
    p.click(first(byName(foot, 'button', /Equip|Take/)));
    expect(onEquip).toHaveBeenCalledTimes(1);
    // Back (in the card step's head) goes to the grid again.
    const backs = byClass(p.root, 'drill-back');
    p.click(first(backs.filter((b) => !isHidden(b))));
    expect(byClass(p.root, 'pc-foot')).toHaveLength(0);
    expectNoSheet(p.root);
  });

  it('Back from the card restores the focus to the tile that opened it', () => {
    const { p } = draw();
    const tile = first(byClass(p.root, 'item-tile'));
    p.click(tile);
    const back = first(byClass(p.root, 'drill-back').filter((b) => !isHidden(b)));
    p.click(back);
    expect(tile.getAttribute('class')).toContain('selected');
    expect(tile.focused).toBeGreaterThan(0);
  });

  it('Back from the grid calls onClose', () => {
    const { p, onClose } = draw();
    p.click(first(byClass(p.root, 'drill-back')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

/** Whether the element or a parent is `hidden` (the list under a step stays mounted). */
function isHidden(el: FakeElement): boolean {
  let at: FakeElement | null = el;
  while (at !== null) {
    if (at.hasAttribute('hidden')) return true;
    at = at.parentNode;
  }
  return false;
}

describe('the Knack picker in a step frame', () => {
  it('is a step with the choices, saves a pick and goes back; no sheet', async () => {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    const v2 = creatureV2(creature);
    if (v2 === null) throw new Error('v2');
    const onClose = vi.fn();
    const onPick = vi.fn(() => Promise.resolve('saved' as const));
    page.draw(stepFrame().place(null, knackSlot({ onClose, creature, v2, busy: false, onPick })));
    expectNoSheet(page.root);
    expect(byClass(page.root, 'choice').length).toBe(v2.knownKnacks.length + 1);
    // The saved one wears the pixel check.
    expect(byClass(page.root, 'check-mark')).toHaveLength(1);
    page.click(first(byClass(page.root, 'choice').slice(1)));
    expect(onPick).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Back calls onClose', () => {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    const v2 = creatureV2(creature);
    if (v2 === null) throw new Error('v2');
    const onClose = vi.fn();
    page.draw(
      stepFrame().place(
        null,
        knackSlot({ onClose, creature, v2, busy: false, onPick: () => Promise.resolve('saved') }),
      ),
    );
    page.click(first(byClass(page.root, 'drill-back')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the Talent Books in a step frame', () => {
  it('v1: a list step with Back and no sheet', () => {
    page = createPage();
    const { creature, state } = pageScene('talents: filled and empty');
    const onClose = vi.fn();
    page.draw(
      stepFrame().place(
        null,
        talentBookSlot({
          onClose,
          creature,
          slot: 1,
          bookSlotBait: state.bookSlotBait,
          bait: 100,
          busy: false,
          onSlot: () => undefined,
        }),
      ),
    );
    expectNoSheet(page.root);
    expect(byClass(page.root, 'book-entry').length).toBeGreaterThan(0);
    // The talent in this slot is marked with the pixel check, not a text one.
    expect(byClass(first(byClass(page.root, 'in-use')), 'check-mark')).toHaveLength(1);
    page.click(first(byClass(page.root, 'drill-back')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('v2: a list step with Back and no sheet', () => {
    page = createPage();
    const { creature } = pageScene('v2: the book');
    const v2 = creatureV2(creature);
    if (v2 === null) throw new Error('v2');
    const onClose = vi.fn();
    page.draw(
      stepFrame().place(
        null,
        talentBookV2Slot({
          onClose,
          creature,
          v2,
          slot: 2,
          bait: 100,
          busy: false,
          onLearn: () => undefined,
          onSlot: () => undefined,
        }),
      ),
    );
    expectNoSheet(page.root);
    expect(byClass(page.root, 'book-entry').length).toBeGreaterThan(1);
    expect(byClass(first(byClass(page.root, 'in-use')), 'check-mark')).toHaveLength(1);
    page.click(first(byClass(page.root, 'drill-back')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the configurator in a canvas drawer (stepFrame)', () => {
  const PARTS: ConfiguratorParts = { stats: true, knack: true, gear: true, talents: true };

  function draw(steps: boolean[] = []) {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    const actions = actionsWith();
    page.draw(
      <CreatureConfigurator
        creature={creature}
        state={scene.state}
        gear={scene.gear}
        busy={false}
        parts={PARTS}
        actions={actions}
        frame={stepFrame({
          above: <p class="muted">Not on the board.</p>,
          onPickerOpen: (open) => steps.push(open),
        })}
        knackWhere="raid"
      />,
    );
    return { p: page, actions, creature, steps };
  }

  it('draws its note above the card and the card in the drawer, with no step yet', () => {
    const { p } = draw();
    expect(visibleText(p.root)).toContain('Not on the board.');
    expect(byClass(p.root, 'configurator')).toHaveLength(1);
    expect(byClass(p.root, 'drill-back')).toHaveLength(0);
  });

  it.each([
    ['gear', /^Hat:/, 'Hat'],
    ['talents', /^Talent slot 1: /, 'Talent Book'],
    ['Knack', /^Knack: /, 'Knack'],
  ])('opens the %s picker as a step with Back, never a sheet', (_name, slot, title) => {
    const steps: boolean[] = [];
    const { p } = draw(steps);
    p.click(button(p.root, slot));
    expectNoSheet(p.root);
    expect(visibleText(first(byClass(p.root, 'drill-head')))).toContain(title);
    expect(steps.at(-1)).toBe(true);
    // The card stays mounted, hidden, so its scroll comes back.
    expect(isHidden(first(byClass(p.root, 'configurator')))).toBe(true);
    p.click(first(byClass(p.root, 'drill-back').filter((b) => !isHidden(b))));
    expect(byClass(p.root, 'drill-head')).toHaveLength(0);
    expect(isHidden(first(byClass(p.root, 'configurator')))).toBe(false);
    expect(steps.at(-1)).toBe(false);
  });

  it('saves a Knack with the context it was given', async () => {
    const { p, actions, creature } = draw();
    p.click(button(p.root, /^Knack: /));
    const other = creatureV2(creature)?.knownKnacks[1];
    if (other === undefined) throw new Error('two Knacks');
    p.click(first(byName(p.root, 'button', new RegExp(other.name))));
    expect(actions.onKnack).toHaveBeenCalledWith(creature, other.id, 'raid');
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it('with the sheet frame the same tap is a dialog', () => {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    page.draw(
      <CreatureConfigurator
        creature={creature}
        state={scene.state}
        gear={scene.gear}
        busy={false}
        parts={PARTS}
        actions={actionsWith()}
        frame={SHEET_FRAME}
      />,
    );
    page.click(button(page.root, /^Hat:/));
    expect(byRole(page.root, 'dialog')).toHaveLength(1);
  });
});

describe("ForeignCreature (another player's creature, read-only)", () => {
  it('shows the head, the Knack, the talents with their text and the worn gear, and has no edit control', () => {
    page = createPage();
    page.draw(
      <ForeignCreature
        species="mossback"
        name="Moss"
        level={12}
        line="Mira · Seat 2"
        knack={{ name: 'Wild Swing' }}
        talents={[
          {
            id: 'quick',
            name: 'Quick to Pounce',
            text: 'Strikes first, +10% Attack',
            about: '',
            golden: false,
            idle: false,
          },
        ]}
        gear={[{ baseId: 'kelp-cap', slot: 'hat', rarity: 'rare', itemLevel: 8, lines: [] }]}
      />,
    );
    const text = visibleText(page.root);
    expect(text).toContain('Moss');
    expect(text).toContain('Mira · Seat 2');
    expect(text).toContain('Wild Swing');
    expect(text).toContain('Quick to Pounce');
    expect(text).toContain('+10% Attack');
    expect(find(page.root, (e) => e.localName === 'button')).toHaveLength(0);
  });
});

describe('TeamCreaturePanel (the one creature drawer of the raid and the Cave)', () => {
  function draw(onPickerOpen?: (open: boolean) => void, onRemove = vi.fn()) {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    page.draw(
      <TeamCreaturePanel
        creature={creature}
        configure={{
          state: scene.state,
          gear: scene.gear,
          busy: false,
          actions: actionsWith(),
          onAnswerCatch: () => undefined,
        }}
        parts={{ stats: true, knack: true, gear: true, talents: true }}
        notes={<p class="muted">Not on the board.</p>}
        buttons={[
          { label: 'Creature page', onAct: () => undefined },
          { label: 'Remove from board', danger: true, onAct: onRemove },
        ]}
        {...(onPickerOpen === undefined ? {} : { onPickerOpen })}
      />,
    );
    return { p: page, onRemove };
  }

  it("draws the note, the card and the caller's buttons, and opens every picker as a step with no sheet", () => {
    const steps: boolean[] = [];
    const { p, onRemove } = draw((open) => steps.push(open));
    expect(visibleText(p.root)).toContain('Not on the board.');
    p.click(button(p.root, /^Remove from board/));
    expect(onRemove).toHaveBeenCalledTimes(1);
    for (const slot of [/^Hat:/, /^Talent slot 1: /, /^Knack: /]) {
      p.click(button(p.root, slot));
      expectNoSheet(p.root);
      expect(steps.at(-1)).toBe(true);
      p.click(first(byClass(p.root, 'drill-back').filter((b) => !isHidden(b))));
      expect(steps.at(-1)).toBe(false);
    }
  });

  it('says so when the creature is gone', () => {
    page = createPage();
    page.draw(
      <TeamCreaturePanel creature={undefined} configure={undefined} parts={{}} buttons={[]} />,
    );
    expect(visibleText(page.root)).toContain('not available');
  });
});

describe('the Knack context', () => {
  it('is "raid" when the screen does not say (what the configurator always sent)', async () => {
    page = createPage();
    const scene = teamSample();
    const creature = withV2(scene.team[0] as Creature, { knack: 0, learned: [0, 1] });
    const actions = actionsWith();
    page.draw(
      <CreatureConfigurator
        creature={creature}
        state={scene.state}
        gear={scene.gear}
        busy={false}
        parts={{ knack: true }}
        actions={actions}
      />,
    );
    page.click(button(page.root, /^Knack: /));
    const other = creatureV2(creature)?.knownKnacks[1];
    if (other === undefined) throw new Error('two Knacks');
    page.click(first(byName(page.root, 'button', new RegExp(other.name))));
    expect(actions.onKnack).toHaveBeenCalledWith(creature, other.id, 'raid');
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});
