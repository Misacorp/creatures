import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_NAME_TAGS, infoActivity, NameTags, tagSubjectOfInfo } from './CreatureHead';
import type { CreatureInfo } from './creature-info';
import { byClass, byName, createPage, visibleText, type Page } from './test-dom';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const INFO: CreatureInfo = {
  name: 'Sparky',
  species: 'zipmouse',
  level: 5,
  element: 'spark',
  role: 'striker',
  shiny: true,
  firstOnServer: true,
  loungeXp: 34,
};

function draw(extra: Partial<Parameters<typeof NameTags>[0]> = {}): Page {
  page = createPage();
  page.draw(
    <NameTags
      creature={tagSubjectOfInfo(INFO)}
      firstOnServer
      activity={infoActivity(INFO)}
      {...extra}
    />,
  );
  return page;
}

describe('NameTags from a creature info', () => {
  it('draws the card set (species of a nickname, Shiny, First on server, Lounging) and no rarity', () => {
    const p = draw();
    const text = visibleText(p.root);
    expect(text).toContain('Zipmouse');
    expect(text).toContain('Shiny');
    expect(text).toContain('First on server');
    expect(text).toContain('Lounging 34');
    expect(byClass(p.root, 'rarity-tag')).toHaveLength(0);
  });

  it('adds the rarity only when asked, and keeps one order', () => {
    const p = draw({ include: ['rarity', ...DEFAULT_NAME_TAGS] });
    expect(byClass(p.root, 'rarity-tag')).toHaveLength(1);
    const text = visibleText(p.root);
    expect(text.indexOf('Shiny')).toBeLessThan(text.indexOf('First on server'));
    expect(text.indexOf('First on server')).toBeLessThan(text.indexOf('Lounging'));
  });

  it('draws only the included tags', () => {
    expect(visibleText(draw({ include: ['shiny'] }).root)).toBe('Shiny');
  });

  it('calls open with the glossary entry of the tag tapped', () => {
    const open = vi.fn();
    const p = draw({ open, include: ['rarity', 'shiny', 'first', 'activity'] });
    for (const name of ['Shiny', 'First on server']) {
      const button = byName(p.root, 'button', name)[0];
      expect(button).toBeDefined();
      p.click(button as NonNullable<typeof button>);
    }
    const lounging = byClass(p.root, 'lounge')[0];
    p.click(lounging as NonNullable<typeof lounging>);
    const rarity = byClass(p.root, 'rarity-tag')[0];
    p.click(rarity as NonNullable<typeof rarity>);
    expect(open.mock.calls.map((c) => c[0] as string)).toEqual([
      'shiny',
      'first-on-server',
      'lounging',
      'rarity',
    ]);
  });

  it('is plain text without open or help (the card)', () => {
    const p = draw({ activity: [] });
    expect(byClass(p.root, 'gtag')).toHaveLength(0);
  });
});
