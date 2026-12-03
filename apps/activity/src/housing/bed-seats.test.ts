import { describe, expect, it } from 'vitest';
import { housing } from '@creatures/game/housing-content';
import { shinyPalette } from '../art';
import { figureLook } from '../ui/CreatureFigure';
import { bedSeat, parseBedSeat } from './bed-seats';
import { composeRoom } from './house-scene';
import { COTTAGE, sceneHouse } from './house-scene-sample';
import { sleeperTint } from './sleeper-light';

describe('bed seats', () => {
  it('names a bed by its room and spot and finds them again, colon in the room id and all', () => {
    const seat = bedSeat('cottage:loft', 'floor-large-a');
    expect(seat).toBe('bed:cottage:loft/floor-large-a');
    expect(parseBedSeat(seat)).toEqual({ roomId: 'cottage:loft', spotId: 'floor-large-a' });
  });

  it('knows no seat of the valley’s places, or nothing', () => {
    expect(parseBedSeat(null)).toBeNull();
    expect(parseBedSeat('school-seat-1')).toBeNull();
    expect(parseBedSeat('bed:')).toBeNull();
    expect(parseBedSeat('bed:loft/')).toBeNull();
    expect(parseBedSeat('bed:nospot')).toBeNull();
  });
});

describe('the beds of a room in the scene', () => {
  it('lists every bed, empty or not, and a sleeper lies where its bed says', () => {
    const house = sceneHouse({ parts: COTTAGE, housemates: 1 });
    let beds = 0;
    let sleepers = 0;
    for (const room of house.rooms) {
      const model = composeRoom(house, room.id, {
        content: housing,
        creatures: 'skip',
        drawing: { bossSprite: () => null, keepsake: () => undefined },
      });
      if (model === null) continue;
      beds += model.beds.length;
      sleepers += model.creatures.length;
      for (const c of model.creatures) {
        const bed = model.beds.find((b) => b.spotId === c.spotId);
        expect(bed, c.spotId).toBeDefined();
        expect([bed?.x, bed?.y]).toEqual([c.x, c.y]);
      }
    }
    expect(sleepers).toBe(1);
    expect(beds).toBeGreaterThanOrEqual(sleepers);
  });
});

describe('a sleeper’s colours', () => {
  const emberling = { species: 'emberling', shiny: false };

  it('are the creature’s own by day, and the room’s evening and night over them after', () => {
    expect(sleeperTint('day', 0)).toBeUndefined();
    const own = figureLook(emberling).sprite.palette;
    const night = figureLook(emberling, undefined, sleeperTint('night', 3)).palette;
    expect(night).toBeDefined();
    expect(night).not.toEqual(own);
    expect(figureLook(emberling, undefined, sleeperTint('twilight', 1)).palette).not.toEqual(night);
  });

  it('wear the Shiny colours under the light', () => {
    const shinyOne = ['emberling', 'splashet', 'cindle', 'zipmouse', 'thornbuck'].find(
      (id) => shinyPalette(id) !== undefined,
    );
    expect(shinyOne).toBeDefined();
    const plain = figureLook(
      { species: shinyOne ?? '', shiny: false },
      undefined,
      sleeperTint('night', 3),
    ).palette;
    expect(
      figureLook({ species: shinyOne ?? '', shiny: true }, undefined, sleeperTint('night', 3))
        .palette,
    ).not.toEqual(plain);
  });
});
