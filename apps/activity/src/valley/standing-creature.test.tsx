/**
 * A creature standing in a place's scene wears its gear: `StandingCreature` and `CreatureSprite` hand the creature's own `gear` to the
 * shared figure (`ui/CreatureFigure`), which draws it (the figure's own test proves the worn sprite). The gear is already part of the
 * creature the valley loads, so nothing is read for it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WornGear } from '../gear-types';
import { createPage, type Page } from '../test-dom';
import type { FigureCreature } from '../ui/CreatureFigure';
import { StandingCreature } from './StandingCreature';
import { CreatureSprite } from './parts';

const seen: FigureCreature[] = [];
vi.mock('../ui/CreatureFigure', () => ({
  CreatureFigure: ({ creature }: { creature: FigureCreature }) => {
    seen.push(creature);
    return <span class="figure" />;
  },
}));

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
  seen.length = 0;
});

const worn: WornGear[] = [
  { id: 'g1', baseId: 'some-base', slot: 'hat', rarity: 'common', itemLevel: 1 },
];

describe('a creature standing in a scene', () => {
  it('StandingCreature gives the figure the gear it wears, and none when it has none', () => {
    const p = createPage();
    page = p;
    p.draw(
      <>
        <StandingCreature
          creature={{ id: 'a', species: 'cindle', shiny: false, gear: worn }}
          scale={3}
        />
        <StandingCreature creature={{ id: 'b', species: 'cindle', shiny: false }} scale={3} />
      </>,
    );
    expect(seen.map((c) => c.gear)).toEqual([worn, undefined]);
  });

  it('CreatureSprite does the same', () => {
    const p = createPage();
    page = p;
    p.draw(<CreatureSprite creature={{ species: 'cindle', shiny: true, gear: worn }} scale={3} />);
    expect(seen[0]?.gear).toEqual(worn);
    expect(seen[0]?.shiny).toBe(true);
  });
});
