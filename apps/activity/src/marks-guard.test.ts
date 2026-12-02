import { describe, expect, it } from 'vitest';

/**
 * A guard for "one look each" (docs/design/ux-patterns.md, base/tokens.css `--ring-picked`). A rule for a picked state (`.on`,
 * `.selected`, `.active`, `[data-selected]`) draws its gold ring with `var(--ring-picked)` (or `--outline-picked`), never its own
 * `inset 0 0 0 ... var(--gold)`; and a drop look (`.drop-over`, `.drop-refused`, `[data-over]`) comes from the drop tokens. The
 * stylesheets that still own a copy are listed with the reason; the list only shrinks.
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
