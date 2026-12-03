/**
 * Every stylesheet `index.css` imports holds at least one rule with a declaration. A merge once emptied `components/bulk-bar.css` and the bag's bulk bar
 * shipped unstyled (its X drawn at full size); nothing failed, because an empty file is still valid CSS.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(path, 'utf8');

const imports = [...read('src/styles/index.css').matchAll(/@import '([^']+)'/g)].map((m) => m[1]);

describe('the imported stylesheets', () => {
  it('finds the imports', () => {
    expect(imports.length).toBeGreaterThan(10);
  });

  it.each(imports)('%s holds at least one rule', (file) => {
    const css = read(`src/styles/${file}`).replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/[^{}\s][^{}]*\{[^{}]*[\w-]\s*:[^{};]+;?\s*\}/);
  });

  it('styles the bulk bar and the X it draws (ui/BulkBar.tsx, CloseGlyph)', () => {
    const css = read('src/styles/components/bulk-bar.css');
    expect(css).toMatch(/\.bulk-bar \{/);
    expect(css).toMatch(/\.bulk-clear \.close-x \{[^}]*width: 0\.875rem/s);
  });
});
