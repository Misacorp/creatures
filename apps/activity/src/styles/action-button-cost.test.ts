import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

/** A cost on a gold button is the normal count badge, dark backing and light number (UX audit VL14). */
it('draws a button cost as a dark badge', () => {
  const css = readFileSync(join(__dirname, 'components/action-button.css'), 'utf8');
  const rule = /\.action-btn \.cost-line \.part-count\.inline \{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(rule).toContain('background: var(--ink)');
  expect(rule).toContain('color: var(--bone)');
});
