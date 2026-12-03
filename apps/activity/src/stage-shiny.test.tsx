import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EventNames } from '@creatures/engine';
import { Stage } from './Stage';
import { byClass, createPage, type Page } from './test-dom';
import { isReplayRow, type ReplayRowEntry } from './raid-api';
import { shinyPalette } from './art';
import live from './fixtures/live-mid.json';

// The canvas has no 2D context in the test DOM, so the sprite says in an attribute whether it was given a palette.
vi.mock('./sprites/Sprite', () => ({
  Sprite: ({ palette }: { palette?: Record<string, string> }) => (
    <canvas data-palette={palette === undefined ? 'none' : 'shiny'} />
  ),
}));

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const NAMES = live.names as unknown as EventNames;
const ROW = live.row.slice(0, 2) as ReplayRowEntry[];

function palettesOf(row: ReplayRowEntry[]): string[] {
  page = createPage();
  page.draw(
    <Stage
      boss={{ id: 'storm-sovereign', name: 'Storm Sovereign', element: 'spark' }}
      hpMax={100}
      hpStart={100}
      rounds={12}
      row={row}
      mineIds={new Set<string>()}
      names={NAMES}
      events={[]}
      index={0}
      anim={null}
    />,
  );
  return byClass(page.root, 'unit-art').flatMap((art) =>
    art.childNodes.flatMap((n) => {
      const el = n as { getAttribute?: (k: string) => string | null };
      const v = el.getAttribute?.('data-palette');
      return v === undefined || v === null ? [] : [v];
    }),
  );
}

describe('a fight draws a creature in its Shiny colours', () => {
  it('draws the Shiny palette in the seat of a creature stored as shiny, and the normal one without the key', () => {
    const first = ROW[0] as ReplayRowEntry;
    expect(shinyPalette(first.species)).toBeDefined();
    const plain = ROW.map((r): ReplayRowEntry => {
      const copy = { ...r };
      delete copy.shiny;
      return copy;
    });
    expect(palettesOf(plain)).toEqual(['none', 'none']);
    expect(
      palettesOf([{ ...(plain[0] as ReplayRowEntry), shiny: true }, plain[1] as ReplayRowEntry]),
    ).toEqual(['shiny', 'none']);
  });

  it('a stored row parses with the key absent and with it present, and not with a wrong type', () => {
    const base = { ...(ROW[0] as ReplayRowEntry) };
    delete base.shiny;
    expect(isReplayRow(base)).toBe(true);
    expect(isReplayRow({ ...base, shiny: true })).toBe(true);
    expect(isReplayRow({ ...base, shiny: 'yes' })).toBe(false);
  });
});
