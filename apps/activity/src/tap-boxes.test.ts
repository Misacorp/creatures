import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(path, 'utf8');

/*
  The UX walk (2026-12-06) found controls whose real hit box fell short of the rule (44 px on a phone, 32 px in a big scene). Each now
  wears the shared invisible tap box, so the drawing is unchanged. A source check: the boxes are CSS, which the fake DOM cannot measure.
*/
describe('tap boxes the walk found short', () => {
  it.each([
    ['src/RaidSummaryParts.tsx', 'class="tap-44" disabled={busy}'],
    ['src/StageResultRow.tsx', 'class="stage-watch tap-44"'],
    ['src/RaidTimeline.tsx', "'step-mark cleared tap-44'"],
    ['src/RaidTimeline.tsx', "'step-mark missed tap-44'"],
    ['src/ui/Popover.tsx', 'class="pop-more tap-44"'],
    ['src/ui/Drawer.tsx', 'class="drawer-handle tap-44"'],
  ])('%s has %s', (file, text) => {
    expect(read(file)).toContain(text);
  });

  it('the Cave lifts its plates above the map so the lower part of their box answers', () => {
    const css = read('src/styles/views/cave-canvas.css');
    const rule = /\.cave-scene > \.rc-top \{[^}]*\}/.exec(css)?.[0] ?? '';
    expect(rule).toContain('z-index: 3');
    expect(rule).toContain('pointer-events: none');
    expect(css).toMatch(
      /\.cave-scene > \.rc-top :is\(\.rc-plate, \.rc-now-button\) \{\s*pointer-events: auto/,
    );
  });

  it('the tray tab reaches up from its foot, as the window ends under it', () => {
    const css = read('src/styles/views/valley.css');
    expect(css).toMatch(/\.vy-tray-handle\.tap-44::before \{[^}]*bottom: 0/);
  });
});
