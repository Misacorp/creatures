// A v2 stage stores which of its fighters are shiny (`FighterSpec.shiny`, with the stage's `shinyKept` marker), so its replay reads
// nothing for it and is exact; a stage stored before the marker still looks the creatures up.
import { describe, expect, it } from 'vitest';
import type { ReplayViewV2 } from '../src/raid-v2-view';
import type { CoreContext } from './helpers';
import { HELSINKI, joinRaid, rows, runRaid } from './raid-helpers';
import { V2_WEEK, v2Player } from './raid-v2-helpers';

const replay = (ctx: CoreContext, userId: string) =>
  ctx.core.raid.replay(userId, V2_WEEK.id, 1, 'stage1') as ReplayViewV2;

const stored = (ctx: CoreContext) =>
  rows<{ input: string }>(ctx.sql, "SELECT input FROM raid_results WHERE phase = 'stage1'")[0];

/** Two players, the first creature of the first one shiny, and stage 1 resolved and finished playing. */
function stageOne(ctx: CoreContext) {
  const players = [1, 2].map((n) => v2Player(ctx, n, { level: 22 }));
  joinRaid(ctx, players);
  const [a] = players as [(typeof players)[0]];
  const placed = rows<{ creature_id: string }>(
    ctx.sql,
    'SELECT creature_id FROM raid_placements WHERE user_id = ? ORDER BY slot',
    a.id,
  );
  const shinyId = placed[0]?.creature_id as string;
  const otherId = placed[1]?.creature_id as string;
  ctx.sql.exec('UPDATE creatures SET shiny = 1 WHERE id = ?', shinyId);
  ctx.clock.t = V2_WEEK.stage1 + 30_000;
  ctx.core.raid.runDue(HELSINKI);
  ctx.clock.t += 24 * 3_600_000;
  return { a, shinyId, otherId };
}

const shinyKeys = (r: ReplayViewV2) =>
  Object.fromEntries(r.fighters.map((f) => [f.key, f.shiny === true]));

describe('shiny fighters in a stored v2 stage', () => {
  it('shows the stored flags, and a creature that becomes shiny later stays not shiny', async () => {
    await runRaid(
      (ctx) => {
        const { a, shinyId, otherId } = stageOne(ctx);
        expect(JSON.parse(stored(ctx)?.input ?? '{}')).toMatchObject({ shinyKept: true });
        // A creature of the stage turns shiny after it was fought (a shiny duplicate catch).
        ctx.sql.exec('UPDATE creatures SET shiny = 1 WHERE id = ?', otherId);
        // Any lookup of creature rows would now find it; a view that reads none shows only the stored flag.
        const marks = shinyKeys(replay(ctx, a.id));
        expect(marks[shinyId]).toBe(true);
        expect(marks[otherId]).toBe(false);
        ctx.sql.exec('DELETE FROM creatures WHERE id = ?', shinyId);
        expect(shinyKeys(replay(ctx, a.id))[shinyId]).toBe(true);
      },
      { start: V2_WEEK.open, core: { combatV2: true } },
    );
  }, 60_000);

  it('a stage stored before the marker (no keys) still shows a creature whose row is shiny', async () => {
    await runRaid(
      (ctx) => {
        const { a, shinyId, otherId } = stageOne(ctx);
        const input = JSON.parse(stored(ctx)?.input ?? '{}') as {
          shinyKept?: true;
          fighters: { shiny?: boolean }[];
        };
        delete input.shinyKept;
        for (const f of input.fighters) delete f.shiny;
        ctx.sql.exec(
          "UPDATE raid_results SET input = ? WHERE phase = 'stage1'",
          JSON.stringify(input),
        );
        const marks = shinyKeys(replay(ctx, a.id));
        expect(marks[shinyId]).toBe(true);
        expect(marks[otherId]).toBe(false);
      },
      { start: V2_WEEK.open, core: { combatV2: true } },
    );
  }, 60_000);
});
