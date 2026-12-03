import { describe, expect, it } from 'vitest';
import { housing } from '@creatures/game/housing-content';
import { shinyPalette } from '../art';
import { blinkSprite } from '../sprites/creature-life';
import { expandRows } from '../sprites/sprite-data';
import { figureLook } from '../ui/CreatureFigure';
import { bedSeat, parseBedSeat } from './bed-seats';
import { composeRoom } from './house-scene';
import { COTTAGE, sceneHouse } from './house-scene-sample';
import { asleepSprite } from './SleeperFigure';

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

describe('a sleeper’s frame', () => {
  const emberling = { species: 'emberling', shiny: false };

  it('is the creature’s own look with its eyes shut by day', () => {
    const shut = asleepSprite(emberling, 'day', 0);
    const own = figureLook(emberling).sprite;
    expect(expandRows(shut)).toEqual(expandRows(blinkSprite(own)));
    expect(expandRows(shut)).not.toEqual(expandRows(own));
  });

  it('wears the Shiny colours, and the room’s evening and night over them', () => {
    const day = asleepSprite(emberling, 'day', 0);
    const shinyOne = ['emberling', 'splashet', 'cindle', 'zipmouse', 'thornbuck'].find(
      (id) => shinyPalette(id) !== undefined,
    );
    expect(shinyOne).toBeDefined();
    const plain = asleepSprite({ species: shinyOne ?? '', shiny: false }, 'day', 0);
    expect(asleepSprite({ species: shinyOne ?? '', shiny: true }, 'day', 0).palette).not.toEqual(
      plain.palette,
    );
    const night = asleepSprite(emberling, 'night', 3);
    expect(night.palette).not.toEqual(day.palette);
    expect(expandRows(night)).toEqual(expandRows(day));
  });
});
