import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PickerOption } from '../roster-picker';
import {
  byClass,
  byRole,
  createPage,
  find,
  visibleText,
  type FakeElement,
  type Page,
} from '../test-dom';
import { CreatureList } from './CreatureList';
import { RosterPicker } from './RosterPicker';
import { recommendedBadge } from './SuggestMark';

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

function option(id: string, over: Partial<PickerOption> = {}): PickerOption {
  return {
    id,
    name: id,
    species: 'sproutle',
    level: 5,
    element: 'grove',
    role: 'guard',
    onBoard: false,
    disabled: null,
    effect: null,
    recommended: false,
    ...over,
  };
}

const OPTIONS = [
  option('stuck', { disabled: 'On a job', busy: 'job' }),
  option('a'),
  option('b', { onBoard: true }),
  option('off', { name: 'Take off', action: true }),
];

function drawList(onPick = vi.fn(), cls?: string): Page {
  page = createPage();
  page.draw(
    <CreatureList
      options={OPTIONS}
      placedNote="Wears it now"
      showEffects={false}
      selection={{ mode: 'pick', onPick }}
      {...(cls === undefined ? {} : { class: cls })}
    />,
  );
  return page;
}

describe('the shared creature list', () => {
  it('is a listbox with an option for each entry, the reason on the one that cannot be picked', () => {
    const p = drawList();
    expect(byRole(p.root, 'listbox')).toHaveLength(1);
    const options = byRole(p.root, 'option');
    expect(options).toHaveLength(4);
    expect(options.map((o) => o.getAttribute('aria-disabled'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ]);
    expect(visibleText(first(options))).toContain('On a job');
    expect(visibleText(options[2] as FakeElement)).toContain('Wears it now');
  });

  it('draws a busy reason as the status badge, any other reason as text, in the pixel font', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={[
          option('j', { disabled: 'On a job', busy: 'job' }),
          option('t', { disabled: 'Away on a trip', busy: 'away' }),
          option('l', { disabled: 'Needs level 12' }),
        ]}
        placedNote="Wears it now"
        showEffects={false}
        reasonSide
        selection={{ mode: 'pick', onPick: () => undefined }}
      />,
    );
    const [job, trip, level] = byRole(page.root, 'option') as [
      FakeElement,
      FakeElement,
      FakeElement,
    ];
    expect(first(byClass(job, 'badge')).getAttribute('class')).toContain('busy');
    expect(visibleText(first(byClass(job, 'badge')))).toBe('On a job');
    expect(first(byClass(trip, 'badge')).getAttribute('class')).toContain('away');
    // The words after "Away" are kept for assistive technology.
    expect(visibleText(trip)).toContain('Away on a trip');
    expect(job.getAttribute('aria-disabled')).toBe('true');
    expect(byClass(level, 'badge')).toHaveLength(0);
    expect(visibleText(first(byClass(level, 'ro-side')))).toBe('Needs level 12');
    expect(first(byRole(page.root, 'listbox')).getAttribute('class')).toContain('pix-panel');
  });

  it('shows an action option as its name alone, with no sprite, level or tags', () => {
    const p = drawList();
    const action = byRole(p.root, 'option')[3] as FakeElement;
    expect(visibleText(action)).toBe('Take off');
    expect(byClass(action, 'ro-tags')).toHaveLength(0);
    expect(byClass(action, 'ro-level')).toHaveLength(0);
  });

  it('takes the focus on the first option that can be picked, and only that one is a tab stop', () => {
    const p = drawList();
    const options = byRole(p.root, 'option');
    expect(options[1]?.focused).toBeGreaterThan(0);
    expect(options.map((o) => o.getAttribute('tabindex'))).toEqual(['-1', '0', '-1', '-1']);
  });

  it('picks with a tap or Enter, never an option that cannot be picked', () => {
    const onPick = vi.fn();
    const p = drawList(onPick);
    const options = byRole(p.root, 'option');
    p.click(first(options));
    expect(onPick).not.toHaveBeenCalled();
    p.click(options[1] as FakeElement);
    expect(onPick).toHaveBeenLastCalledWith('a');
    // The tap on the disabled option moved the active option to it: two Downs reach "b".
    p.key(first(byRole(p.root, 'listbox')), 'ArrowDown');
    p.key(first(byRole(p.root, 'listbox')), 'ArrowDown');
    p.key(first(byRole(p.root, 'listbox')), 'Enter');
    expect(onPick).toHaveBeenLastCalledWith('b');
  });

  it('puts the note and the reason at the right of the row with reasonSide, not under the name', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={OPTIONS}
        placedNote="Wears it now"
        showEffects={false}
        reasonSide
        selection={{ mode: 'pick', onPick: () => undefined }}
      />,
    );
    const options = byRole(page.root, 'option');
    const stuck = first(options);
    const side = first(byClass(stuck, 'ro-side'));
    expect(visibleText(side)).toBe('On a job');
    // A direct child of the row, after the text column: the row's own alignment centres it.
    expect((stuck.childNodes as FakeElement[]).at(-1)).toBe(side);
    expect(byClass(first(byClass(stuck, 'ro-text')), 'ro-reason')).toHaveLength(0);
    const wearer = options[2] as FakeElement;
    // A row that is in use now wears the tick badge, not words; the words are for screen readers.
    expect(byClass(wearer, 'ro-side')).toHaveLength(0);
    expect(visibleText(first(byClass(wearer, 'in-use-mark')))).toBe('Wears it now');
    // Nothing to say, nothing drawn.
    expect(byClass(options[1] as FakeElement, 'ro-side')).toHaveLength(0);
  });

  it('keeps them under the name by default (the raid and dungeon sheet)', () => {
    const p = drawList();
    expect(byClass(p.root, 'ro-side')).toHaveLength(0);
    expect(byClass(first(byRole(p.root, 'option')), 'ro-reason')).toHaveLength(1);
  });

  it('can be drawn flat, for a drawer body that scrolls instead of the list', () => {
    const p = drawList(vi.fn(), 'flat');
    expect(first(byRole(p.root, 'listbox')).getAttribute('class')).toBe(
      'roster-list pix-panel flat',
    );
  });
});

describe('the creature list in choose mode and with its optional parts', () => {
  function radiosOf(root: FakeElement): FakeElement[] {
    return find(root, (e) => e.localName === 'input' && e.getAttribute('type') === 'radio');
  }

  it('is a fieldset of native radios that stay chosen, the busy row a disabled radio with its reason', () => {
    const onChange = vi.fn();
    page = createPage();
    page.draw(
      <CreatureList
        options={OPTIONS.slice(0, 3)}
        selection={{ mode: 'choose', name: 'who', value: 'a', onChange, legend: 'Who goes?' }}
        reasonSide
      />,
    );
    expect(byRole(page.root, 'listbox')).toHaveLength(0);
    const radios = radiosOf(page.root);
    expect(radios).toHaveLength(3);
    expect(radios.map((r) => r.hasAttribute('disabled'))).toEqual([true, false, false]);
    expect(radios.map((r) => r.getAttribute('name'))).toEqual(['who', 'who', 'who']);
    expect(visibleText(first(find(page.root, (e) => e.localName === 'legend')))).toBe('Who goes?');
    // The chosen row has the gold ring class, and only that one.
    expect(byClass(page.root, 'on')).toHaveLength(1);
    page.event(radios[2] as FakeElement, 'change');
    expect(onChange).toHaveBeenCalledWith('b');
    expect(visibleText(first(byClass(page.root, 'ro-side')))).toBe('On a job');
  });

  it('draws the quiet note, and the side and more slots only where they apply', () => {
    const rows = [
      option('a', { note: 'Crafting level 3' }),
      option('x', { disabled: 'On a job', busy: 'job' }),
    ];
    page = createPage();
    page.draw(
      <CreatureList
        options={rows}
        selection={{ mode: 'pick', onPick: () => undefined }}
        reasonSide
        side={(o) => <b class="clock">{`3 h ${o.id}`}</b>}
        more={(o) => <i class="extra">{`more ${o.id}`}</i>}
      />,
    );
    expect(byClass(page.root, 'ro-tags')).toHaveLength(2);
    expect(visibleText(first(byClass(page.root, 'ro-quiet')))).toBe('Crafting level 3');
    expect(byClass(page.root, 'extra')).toHaveLength(2);
    // The right-end detail is only for a row that can be picked; the other row has its reason there.
    expect(byClass(page.root, 'clock').map((c) => visibleText(c))).toEqual(['3 h a']);
    expect(visibleText(first(byClass(page.root, 'ro-side')))).toBe('On a job');
  });

  it('colours a creature name by its species rarity and says the rarity aloud, but not an action row', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={[option('a'), option('off', { name: 'Take off', action: true })]}
        selection={{ mode: 'pick', onPick: () => undefined }}
      />,
    );
    const [creature, action] = byClass(page.root, 'ro-name') as [FakeElement, FakeElement];
    expect(creature.getAttribute('class')).toMatch(/rarity-name rarity-(common|rare|epic|mythic)/);
    expect(visibleText(creature)).toMatch(/^a, \w+$/);
    expect(action.getAttribute('class')).toBe('ro-name');
    // The level stays the quiet text, not the rarity colour.
    expect(first(byClass(page.root, 'ro-level')).getAttribute('class')).toBe('ro-level');
  });

  it('leaves the chips out with chips off', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={[option('a')]}
        chips={false}
        selection={{ mode: 'pick', onPick: () => undefined }}
      />,
    );
    expect(byClass(page.root, 'ro-tags')).toHaveLength(0);
    expect(byClass(page.root, 'ro-detail')).toHaveLength(0);
  });

  it('shows the level by default and leaves it out with level off', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={[option('a')]}
        selection={{ mode: 'pick', onPick: () => undefined }}
      />,
    );
    expect(byClass(page.root, 'ro-level')).toHaveLength(1);
    page.unmount();
    page = createPage();
    page.draw(
      <CreatureList
        options={[option('a')]}
        level={false}
        selection={{ mode: 'pick', onPick: () => undefined }}
      />,
    );
    expect(byClass(page.root, 'ro-level')).toHaveLength(0);
    expect(visibleText(page.root)).not.toMatch(/Lv \d/);
  });

  it('folds extra rows behind a FoldRow in the same radio group, listed only when open', () => {
    const onToggle = vi.fn();
    const draw = (open: boolean): void => {
      page?.unmount();
      page = createPage();
      page.draw(
        <CreatureList
          options={[option('a')]}
          selection={{ mode: 'choose', name: 'who', value: null, onChange: vi.fn(), legend: 'Who' }}
          fold={{
            options: [option('low', { disabled: 'Needs level 3' })],
            label: '1 more creature needs level 3',
            open,
            onToggle,
            id: 'who-folded',
          }}
        />,
      );
    };
    draw(false);
    expect(radiosOf(page?.root as FakeElement)).toHaveLength(1);
    const fold = first(find(page?.root as FakeElement, (e) => e.localName === 'button'));
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(fold.getAttribute('aria-controls')).toBe('who-folded');
    page?.event(fold, 'click');
    expect(onToggle).toHaveBeenCalledTimes(1);
    draw(true);
    const radios = radiosOf(page?.root as FakeElement);
    expect(radios.map((r) => r.getAttribute('name'))).toEqual(['who', 'who']);
    expect(radios.map((r) => r.hasAttribute('disabled'))).toEqual([false, true]);
    expect(find(page?.root as FakeElement, (e) => e.localName === 'fieldset')).toHaveLength(1);
  });
});

describe('the creature sheet that opens from a page', () => {
  function drawSheet(over: { status?: string } = {}) {
    const onClose = vi.fn();
    const behind = vi.fn();
    page = createPage();
    page.draw(
      <div onKeyDown={behind}>
        <RosterPicker
          title="Choose a creature"
          {...over}
          options={OPTIONS}
          placedNote="Wears it now"
          showEffects={false}
          anchor={() => null}
          onPick={() => undefined}
          onClose={onClose}
        />
      </div>,
    );
    return { p: page, onClose, behind };
  }

  it('is a drawer with its title and the shared list; the note beside the title is optional', () => {
    const { p } = drawSheet();
    const dialog = first(byRole(p.root, 'dialog'));
    expect(visibleText(first(byClass(dialog, 'drawer-title')))).toBe('Choose a creature');
    expect(byRole(dialog, 'listbox')).toHaveLength(1);
    expect(byClass(dialog, 'drawer-meta')).toHaveLength(0);
    page?.unmount();
    const noted = drawSheet({ status: '2 / 3 placed' }).p;
    expect(visibleText(first(byClass(noted.root, 'drawer-meta')))).toBe('2 / 3 placed');
  });

  it('keeps Tab between the Close button and the list, and never lets it out', () => {
    const { p } = drawSheet();
    const close = first(byClass(p.root, 'drawer-close'));
    const stop = byRole(p.root, 'option').find((o) => o.getAttribute('tabindex') === '0');
    expect(stop).toBeDefined();
    const option = stop as FakeElement;
    option.focus();
    // Tab from the list's one stop goes round to Close; Shift+Tab from Close goes to the list.
    expect(p.key(option, 'Tab').defaultPrevented).toBe(true);
    expect(p.document.activeElement).toBe(close);
    expect(p.key(close, 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(p.document.activeElement).toBe(option);
  });

  it('puts a status sentence on its own line under the title, not beside it', () => {
    const { p } = drawSheet({ status: 'A scout at another seat swaps places with this one.' });
    expect(byClass(p.root, 'drawer-meta')).toHaveLength(0);
    expect(visibleText(first(byClass(p.root, 'roster-status')))).toContain('swaps places');
  });

  it('puts the focus on the list option that is the tab stop, not on the drawer', () => {
    const { p } = drawSheet();
    const stop = byRole(p.root, 'option').find((o) => o.getAttribute('tabindex') === '0');
    expect(p.document.activeElement).toBe(stop);
  });

  it('closes on Escape', () => {
    const { p, onClose } = drawSheet();
    p.key(first(byRole(p.root, 'dialog')), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the right-hand badge and the in-use tick', () => {
  it('draws the one badge of a row after the row, and nothing for a row it returns nothing for', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={[option('a'), option('b')]}
        selection={{ mode: 'pick', onPick: () => undefined }}
        badge={(o) => (o.id === 'a' ? <span>Crafting level 3</span> : null)}
      />,
    );
    const [a, b] = byRole(page.root, 'option');
    expect(visibleText(first(byClass(a as FakeElement, 'ro-badge')))).toBe('Crafting level 3');
    expect(byClass(b as FakeElement, 'ro-badge')).toHaveLength(0);
  });

  it('shows the Recommended mark as that badge, not on the name line', () => {
    page = createPage();
    page.draw(
      <CreatureList
        options={[option('a', { recommended: true }), option('b')]}
        selection={{ mode: 'pick', onPick: () => undefined }}
        badge={recommendedBadge}
      />,
    );
    const [a, b] = byRole(page.root, 'option');
    const badge = first(byClass(a as FakeElement, 'ro-badge'));
    expect(byClass(badge, 'suggest-mark')).toHaveLength(1);
    expect(byClass(first(byClass(a as FakeElement, 'ro-line')), 'suggest-mark')).toHaveLength(0);
    expect(byClass(b as FakeElement, 'suggest-mark')).toHaveLength(0);
  });

  it('marks a creature that is in use (worn, posted, in the team) with the tick badge, never with words or a tint', () => {
    const p = drawList();
    const row = byRole(p.root, 'option')[2] as FakeElement;
    expect(byClass(row, 'in-use-mark')).toHaveLength(1);
    expect(byClass(row, 'check-mark')).toHaveLength(1);
    // The words are for screen readers only; no visible note, no `ro-note` line.
    expect(byClass(row, 'ro-note')).toHaveLength(0);
    expect(byClass(byRole(p.root, 'option')[1] as FakeElement, 'in-use-mark')).toHaveLength(0);
  });
});
