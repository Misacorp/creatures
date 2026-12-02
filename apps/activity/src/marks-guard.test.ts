import { describe, expect, it } from 'vitest';

/**
 * A guard for "one look each" (docs/design/ux-patterns.md, base/tokens.css `--ring-picked`). A rule for a picked state (`.on`,
 * `.selected`, `.active`, `[data-selected]`) draws its gold ring with `var(--ring-picked)` (or `--outline-picked`), never its own
 * `inset 0 0 0 ... var(--gold)`; and a drop look (`.drop-over`, `.drop-refused`, `[data-over]`) comes from the drop tokens. The
 * stylesheets that still own a copy are listed with the reason; the list only shrinks.
 *
 * It also keeps the old looks of "in use" from coming back (CG06, 2026-12-02): "in use" (worn, slotted, saved, in the team now) is the
 * `InUseMark` tick badge in a corner and nothing else: not a word ("Worn", "Wears it now", "In the team"), not a tinted row with a gold
 * bar, not a boxed "Slot 1" chip, not a gold ring with a tick after the name.
 */

const sheets = import.meta.glob<string>('./styles/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Stylesheets another session owns; each names the selector that should move to the token. */
const OWNED_ELSEWHERE: Readonly<Record<string, string>> = {
  './styles/views/housing.css': '.house-spot[data-selected] (housing session)',
  './styles/views/canvas.css': 'button.cv-target.cv-over (valley session)',
  './styles/views/signpost.css': '.sp-seat.over (valley session)',
};

/** A mark inside a row (the corner box of a bulk selection, a radio's dot) is the widget's own, not the row's ring. */
const WIDGET_PART = /\.(select-box|find-radio)\b/;
const PICKED_SELECTOR = /(\.on|\.selected|\.active|\.chosen|\[data-selected\])(\s|,|:|\{|\[|$)/;
const OWN_GOLD_RING = /(inset 0 0 0 [^;]*var\(--gold\)|outline:[^;]*var\(--gold\))/;
const OWN_DROP_LOOK = /(outline:[^;]*var\(--(good|bad)\))/;

interface Rule {
  selector: string;
  body: string;
}

function rulesOf(css: string): Rule[] {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: Rule[] = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = pattern.exec(stripped); m !== null; m = pattern.exec(stripped)) {
    rules.push({ selector: (m[1] ?? '').trim(), body: m[2] ?? '' });
  }
  return rules;
}

describe('the picked ring and the drop look', () => {
  it('scans the stylesheets (the guard is not looking at nothing)', () => {
    expect(Object.keys(sheets).length).toBeGreaterThan(50);
  });

  it('is drawn from the tokens by every picked state', () => {
    const offenders: string[] = [];
    for (const [file, css] of Object.entries(sheets)) {
      if (file.endsWith('/base/tokens.css') || OWNED_ELSEWHERE[file] !== undefined) continue;
      for (const rule of rulesOf(css)) {
        if (
          PICKED_SELECTOR.test(rule.selector) &&
          !WIDGET_PART.test(rule.selector) &&
          OWN_GOLD_RING.test(rule.body)
        ) {
          offenders.push(`${file}: ${rule.selector.replace(/\s+/g, ' ')}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('is drawn from the tokens by every drop-over place', () => {
    const offenders: string[] = [];
    for (const [file, css] of Object.entries(sheets)) {
      if (file.endsWith('/base/tokens.css') || OWNED_ELSEWHERE[file] !== undefined) continue;
      for (const rule of rulesOf(css)) {
        if (
          /drop-over|drop-refused|\[data-over\]/.test(rule.selector) &&
          OWN_DROP_LOOK.test(rule.body)
        ) {
          offenders.push(`${file}: ${rule.selector.replace(/\s+/g, ' ')}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

const sources = import.meta.glob<string>(
  [
    './ItemTile.tsx',
    './ui/CreatureList.tsx',
    './ui/ChoiceList.tsx',
    './creature-page/TalentBook*.tsx',
    './creature-page/KnackPicker.tsx',
    './creature-page/ItemPicker.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
);

describe('the one "in use" mark', () => {
  const all = (): string => Object.values(sheets).join('\n');

  it('scans the sources it guards', () => {
    expect(Object.keys(sources).length).toBe(7);
  });

  it('is not a word in a tile corner, a tinted row, a gold bar or a boxed slot chip', () => {
    const css = all();
    expect(css).not.toMatch(/\.item-tile-flag/);
    expect(css).not.toMatch(/\.roster-option\.on-board/);
    for (const rule of rulesOf(css)) {
      if (/\.book-entry\.in-use/.test(rule.selector)) expect(rule.body).toBe('');
      if (/\.book-slot-mark/.test(rule.selector))
        expect(rule.body).not.toMatch(/box-shadow|background/);
    }
  });

  it('is drawn by the tiles, rows and choices with `InUseMark`, never with a flag, a note or an inline check', () => {
    const text = (name: string): string =>
      Object.entries(sources).find(([file]) => file.endsWith(name))?.[1] ?? '';
    expect(text('/ItemTile.tsx')).toContain('InUseMark');
    expect(text('/ItemTile.tsx')).not.toMatch(/item-tile-flag/);
    expect(text('/ui/CreatureList.tsx')).toContain('InUseMark');
    expect(text('/ui/CreatureList.tsx')).not.toMatch(/\{placedNote\}/);
    expect(text('/ui/CreatureList.tsx')).not.toContain('<SuggestMark');
    for (const book of ['/TalentBookDrawer.tsx', '/TalentBookV2Drawer.tsx']) {
      expect(text(book)).toContain('InUseMark');
      expect(text(book)).not.toContain('<CheckMark');
    }
    expect(text('/KnackPicker.tsx')).toContain('inUse=');
    expect(text('/KnackPicker.tsx')).not.toContain('selected=');
    expect(text('/ItemPicker.tsx')).not.toMatch(/flag=/);
  });

  it('keeps the picked ring one look: the item tile shown is ringed with the picked outline, not a pale inner frame', () => {
    const tile =
      Object.entries(sheets).find(([file]) => file.endsWith('/item-tile.css'))?.[1] ?? '';
    expect(tile).not.toMatch(/var\(--bone\)/);
    const shown = rulesOf(tile).find((r) => /item-tile\.selected/.test(r.selector));
    expect(shown?.body).toContain('var(--outline-picked)');
  });
});
