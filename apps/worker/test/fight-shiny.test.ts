/**
 * A stored fight keeps whether each creature was shiny (`shiny: true`, absent otherwise), written from the creature's own row at the
 * moment the fight is built, so a replay draws the Shiny colours even if the creature is gone. A fight stored without the key still reads.
 */
import { describe, expect, it } from 'vitest';
import { fighterV2 } from '../src/fighter-v2';
import { rowOf } from '../src/dungeon-rows';
import { slotFor } from '../src/raid-resolve';
import { loadCreaturesById } from '../src/raid-teams';
import { fighterOf, loadV2Creatures } from '../src/raid-v2-fighters';
import { fightRow } from '../src/raid-view';
import { fighterViews } from '../src/raid-v2-view';
import { learnedOf } from '../src/talent-v2-store';
import { runCore } from './helpers';
import { nextGuild, seedPlayer } from './raid-helpers';

describe('a fight stores which creatures are shiny', () => {
  it('writes shiny from the creature row into every kind of fight slot, and leaves it out otherwise', async () => {
    await runCore(nextGuild(), (ctx) => {
      const p = seedPlayer(ctx, 1, { species: ['cindle', 'splashet'], creatures: 2, level: 8 });
      const [shinyId, plainId] = p.creatureIds as [string, string];
      ctx.sql.exec('UPDATE creatures SET shiny = 1 WHERE id = ?', shinyId);

      const team = loadCreaturesById(ctx.sql, p.id, [shinyId, plainId]);
      const shiny = team.find((c) => c.id === shinyId);
      const plain = team.find((c) => c.id === plainId);
      if (shiny === undefined || plain === undefined) throw new Error('no creature');
      expect(shiny.shiny).toBe(true);
      expect('shiny' in plain).toBe(false);

      // The v1 raid slot, and the replay rows built from it (the dungeon's and the raid's).
      const slots = [slotFor(shiny, 'm1'), slotFor(plain, 'm1')];
      expect(slots[0]?.shiny).toBe(true);
      expect(slots[1]?.shiny).toBeUndefined();
      expect(rowOf(slots).map((r) => r.shiny)).toEqual([true, undefined]);
      const input = { row: slots } as unknown as Parameters<typeof fightRow>[0];
      expect(fightRow(input).map((r) => r.shiny)).toEqual([true, undefined]);

      // The v2 fighters (the dungeon's, the raid's) and their view.
      expect(fighterV2(shiny, learnedOf(ctx.sql, shinyId)).shiny).toBe(true);
      expect(fighterV2(plain, learnedOf(ctx.sql, plainId)).shiny).toBeUndefined();
      const raid = loadV2Creatures(ctx.sql, [shinyId, plainId]);
      const fighters = [shinyId, plainId].map((id, i) =>
        fighterOf(raid.get(id) as never, 'm1', { row: 0, col: i }),
      );
      expect(fighters.map((f) => f.shiny)).toEqual([true, undefined]);
      const input2 = { fighters } as unknown as Parameters<typeof fighterViews>[0];
      expect(fighterViews(input2, null).map((f) => f.shiny)).toEqual([true, undefined]);
      return Promise.resolve();
    });
  });

  it('a creature that is not shiny in its row is not shiny in the fight', async () => {
    await runCore(nextGuild(), (ctx) => {
      const p = seedPlayer(ctx, 2, { species: ['cindle'], creatures: 1, level: 8 });
      const team = loadCreaturesById(ctx.sql, p.id, p.creatureIds);
      // A team creature carries only what its row says; no request field is read anywhere on the way.
      expect(slotFor(team[0] as never, 'm1').shiny).toBeUndefined();
      return Promise.resolve();
    });
  });

  it('a fight stored without the key still reads, as not shiny', () => {
    const old = [
      {
        id: 'a',
        name: 'A',
        speciesId: 'cindle',
        element: 'ember',
        role: 'striker',
        level: 3,
        ownerId: 'm1',
      },
    ] as never;
    expect(rowOf(old).map((r) => r.shiny)).toEqual([undefined]);
    expect(fightRow({ row: old } as never).map((r) => r.shiny)).toEqual([undefined]);
  });
});
