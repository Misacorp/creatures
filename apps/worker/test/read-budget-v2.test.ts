// The read budget of the combat v2 paths (the `COMBAT_V2` flag on; docs/design/combat/integration.md, section 8):
// the creature page load, a Knack save, a talent learn and a role-changing evolution, and the raid weekend's own paths (the week's view,
// a placement, a swap request and its answer), in the month-old guild of
// `read-world.ts` where every creature carries a v2 talent and a Knack and each player's books are full. Like
// `read-budget.test.ts`: each budget is about 1.5x what the path read when it was set (the measured value is
// next to it), a failure lists the top statements, and a budget is raised only with a reason in the PR. It is a
// file of its own because the guild is seeded once per file.
import { describe, expect, it } from 'vitest';
import { playV2Day, scaleV2Foes } from './dungeon-v2-reads';
import { RULES } from '@creatures/game';
import { MINUTE } from './raid-helpers';
import { V2_WEEK } from './raid-v2-helpers';
import { windowRoundsOf } from '../src/raid-v2-core';
import { expectReadsUnder, type ReadReport } from './read-meter';
import { GUILD_ID, boardSwap, callAs, inGuild, seedWorld, userId } from './read-world';

/** Budgets, rows read per call (the measured value is in the comment). */
const BUDGET_V2 = {
  '/api/state': 900, // measured 607: the creature page load with the flag on (465 in the v1 world; the v2 books and learned talents add 2 statements, about 140 rows)
  knack: 650, // measured 435: saving a Knack, which answers with the state (the Knack itself is 3 statements)
  learn: 680, // measured 454: learning a talent for Bait (the ledger spend, the book check, the insert), and the state
  '/api/raid': 780, // measured 744 (517 when set; 743 before the stage-playing check, which adds one row; the board's talents and worn gear come from the loads that were already there): a v2 week with 15 players and three placed creatures each (the track's boss, the carry row, the open swap requests of the caller, one load of the board's creatures with their talents and gear lines for the board and the move preview; no readiness band)
  board: 170, // measured 110: one placement (a swap of two creatures, without the view) with a teammate's board socket open on a v2 week
  ask: 135, // measured 87: a swap request (the party's two slots, the caller's open requests, the insert) and the answer's list
  accept: 90, // measured 57: accepting a request (the request by its indexes, both slots, the move)
  evolve: 700, // measured 461: a role-changing evolution with its replacement roll (the line's book is read once per slot), and the state
} as const;

/** Budgets of the v2 dungeon day, rows read per call (the measured value is in the comment). */
const BUDGET_DUNGEON_V2 = {
  start: 480, // measured 319: the team's creatures with their v1 talents and gear (as a v1 start reads them) and a v2 talent read per creature
  room: 80, // measured 53: a move into a room: the step, the fight and the state (the fight reads no row)
  camp: 80, // measured 52: the camp's rest
  act: 170, // measured 111 for the act that ends the run (its payout and summary), 52 or 53 for the others
  replay: 90, // measured 61: the run's replay with its stored fights
} as const;

describe('read budget: combat v2', () => {
  it('measures the creature page load, a Knack save, a talent learn and a role-changing evolution with the flag on', async () => {
    await inGuild(async (env) => {
      const { metered, clock } = env;
      const world = await seedWorld(env, { combatV2: true });
      const { core, secrets, creatures } = world;
      const mine = creatures[userId(1)] ?? [];
      const first = mine[0] as string;
      // Warm: the first call of the day pays one-off work.
      clock.t += 6 * MINUTE;
      await callAs(core, secrets, 1, '/api/state');
      clock.t += MINUTE;
      const measured = await metered.measure(() => callAs(core, secrets, 1, '/api/state'));
      const state = measured.reads;
      const body = measured.result as {
        creatures: { id: string; knack?: string | null; talentsV2?: { book: unknown[] } }[];
      };
      // The payload is the v2 one: a Knack and the line's whole book on every creature.
      expect(body.creatures.find((c) => c.id === first)?.talentsV2?.book).toHaveLength(7);
      expect(body.creatures.every((c) => c.knack !== undefined)).toBe(true);

      const knack = (
        await metered.measure(() =>
          callAs(core, secrets, 1, `/api/creatures/${first}/knack`, {
            method: 'PUT',
            body: { knack: null },
          }),
        )
      ).reads;

      // A talent in the line's book that the creature has not learned (it learned only its own).
      const row = metered.sql
        .exec<{ line: string }>('SELECT line FROM creatures WHERE id = ?', first)
        .one();
      const learned = metered.sql
        .exec<{ talent_id: string }>(
          'SELECT talent_id FROM creature_talents_v2 WHERE creature_id = ?',
          first,
        )
        .toArray()
        .map((r) => r.talent_id);
      const other = metered.sql
        .exec<{ talent_id: string }>(
          'SELECT talent_id FROM line_talents WHERE user_id = ? AND line = ?',
          userId(1),
          row.line,
        )
        .toArray()
        .map((r) => r.talent_id)
        .find((id) => !learned.includes(id));
      expect(other, 'a talent in the book that the creature has not learned').toBeDefined();
      const learn = (
        await metered.measure(() =>
          callAs(core, secrets, 1, `/api/creatures/${first}/talents-v2/learn`, {
            method: 'POST',
            body: { talentId: other, idempotencyKey: 'read-budget-learn-0001' },
          }),
        )
      ).reads;

      // A Mossback at level 15 grows into the Payoff Bloomback; its slotted Setter-only talent is replaced.
      const moss = metered.sql
        .exec<{ id: string }>(
          "SELECT id FROM creatures WHERE user_id = ? AND species = 'mossback'",
          userId(1),
        )
        .one().id;
      metered.sql.exec('UPDATE creatures SET level = 15 WHERE id = ?', moss);
      metered.sql.exec('DELETE FROM creature_talents_v2 WHERE creature_id = ?', moss);
      metered.sql.exec(
        "INSERT INTO creature_talents_v2 (creature_id, talent_id, slot, learned_at) VALUES (?, 'owners-mark', 1, 1)",
        moss,
      );
      const evolve = (
        await metered.measure(() =>
          callAs(core, secrets, 1, `/api/creatures/${moss}/evolve`, {
            method: 'POST',
            body: { species: 'bloomback', idempotencyKey: 'read-budget-evolve-0001' },
          }),
        )
      ).reads;

      // The raid weekend on v2: the week is a v2 week (the seeded players joined it), 15 players with three creatures each.
      const raidView = (await metered.measure(() => callAs(core, secrets, 1, '/api/raid'))).reads;
      const board = await boardSwap(env, world);
      const slotsOf = (id: string): number[] =>
        metered.sql
          .exec<{ slot: number }>(
            'SELECT slot FROM raid_placements WHERE user_id = ? ORDER BY slot',
            id,
          )
          .toArray()
          .map((r) => r.slot);
      const mineSlots = slotsOf(userId(1));
      const theirSlots = slotsOf(userId(3));
      const ask = (
        await metered.measure(() =>
          callAs(core, secrets, 1, '/api/raid/swap', {
            method: 'POST',
            body: { slotA: mineSlots[0], slotB: theirSlots[0] },
          }),
        )
      ).reads;
      const incoming = (await callAs(core, secrets, 3, '/api/raid/swap')) as {
        incoming: { id: string }[];
      };
      const accept = (
        await metered.measure(() =>
          callAs(core, secrets, 3, `/api/raid/swap/${incoming.incoming[0]?.id as string}/accept`, {
            method: 'POST',
          }),
        )
      ).reads;

      expectReadsUnder('v2 /api/state', state, BUDGET_V2['/api/state']);
      expectReadsUnder('v2 knack save', knack, BUDGET_V2.knack);
      expectReadsUnder('v2 talent learn', learn, BUDGET_V2.learn);
      expectReadsUnder('v2 evolve', evolve, BUDGET_V2.evolve);
      expectReadsUnder('v2 /api/raid', raidView, BUDGET_V2['/api/raid']);
      expectReadsUnder('v2 raid placement', board, BUDGET_V2.board);
      expectReadsUnder('v2 swap request', ask, BUDGET_V2.ask);
      expectReadsUnder('v2 swap accept', accept, BUDGET_V2.accept);
    });
  }, 60_000);
});

/** Budgets of a stage that plays as it happens, rows read per call (the measured value is in the comment). */
const BUDGET_PLAYING = {
  '/api/raid': 920, // measured 614: the same week view as the open one (the stage's input is read once more for the board as it stood) in the 15-player party of 45 creatures
  replay: 60, // measured 45 (was 128: 90 of them were the shiny check of the stage's 45 fighters, now stored with the stage, `shinyKept`); 15 are the players' names; no query for the clock: the window comes from the stored row
  afterReplay: 60, // measured 45: the played stage's replay is the same call
} as const;

describe('read budget: a stage that plays as it happens', () => {
  it('measures the week view and the replay while stage 1 plays, and ten players watching it', async () => {
    await inGuild(
      async (env) => {
        const { metered, clock } = env;
        const world = await seedWorld(env, { combatV2: true });
        const { core } = world;
        clock.t = V2_WEEK.stage1 + 30_000;
        await core.alarm();
        // The sessions of a Monday are over by Saturday: the ten watchers log in again.
        const secrets = new Map<string, string>();
        for (let p = 1; p <= 10; p++) {
          secrets.set(
            userId(p),
            await core.createSession(GUILD_ID, {
              id: userId(p),
              displayName: `Player ${String(p)}`,
            }),
          );
        }
        const created = metered.sql
          .exec<{ created_at: number; summary: string }>(
            "SELECT created_at, summary FROM raid_results WHERE phase = 'stage1' LIMIT 1",
          )
          .one();
        const summary = JSON.parse(created.summary) as {
          rounds: number;
          v2?: { windowRounds?: number };
        };
        // The window is the boss's full length (the stage may have played fewer rounds).
        const rounds = windowRoundsOf(summary);
        const path = `/api/raid/replay/${V2_WEEK.id}/1/stage1`;
        clock.t = created.created_at + 1000;
        // Warm: the session and the day's first-call work.
        await callAs(core, secrets, 1, '/api/raid');
        const view = (await metered.measure(() => callAs(core, secrets, 1, '/api/raid'))).reads;
        const first = await metered.measure(() => callAs(core, secrets, 1, path));
        expect(first.result).toMatchObject({ playing: true });
        // Ten watchers fetch the replay at the start of every round (the client's `nextRoundAt`), never on a poll.
        let watching = 0;
        let worst = 0;
        // Measured: 10 watchers x 6 rounds = 60 fetches, 7,756 rows (worst call 132). A real stage is about 9 rounds: about 11,600 rows a stage.
        for (let r = 0; r < rounds; r++) {
          clock.t = created.created_at + r * RULES.raid.v2.liveRoundMs + 1000;
          for (let p = 1; p <= 10; p++) {
            const m = await metered.measure(() => callAs(core, secrets, p, path));
            watching += m.reads.total;
            worst = Math.max(worst, m.reads.total);
          }
        }
        clock.t = created.created_at + rounds * RULES.raid.v2.liveRoundMs;
        // The first touch after the end pays the stage (measured in its own case below); the replay is measured after it.
        core.raid.settleDueLive();
        const after = await metered.measure(() => callAs(core, secrets, 1, path));
        expect(after.result).toMatchObject({ rounds: summary.rounds });
        expect(worst).toBeLessThanOrEqual(BUDGET_PLAYING.replay);
        // Ten watchers over a whole stage stay a small share of the day's allowance.
        expect(watching).toBeLessThanOrEqual(rounds * 10 * BUDGET_PLAYING.replay);
        expectReadsUnder('v2 /api/raid while a stage plays', view, BUDGET_PLAYING['/api/raid']);
        expectReadsUnder('v2 replay while a stage plays', first.reads, BUDGET_PLAYING.replay);
        expectReadsUnder('v2 replay of a played stage', after.reads, BUDGET_PLAYING.afterReplay);
      },
      { fresh: true },
    );
  }, 60_000);
});

/** Budgets of the gear lock while a stage plays (a refused equip and Equip best of a whole party), rows read per call. */
const BUDGET_LOCK = {
  equip: 40, // measured 26: a refused equip (the item, the creature, one week read and one filtered scan of the recent stage rows)
  equipBest: 47, // measured 31 for seven creatures (43 when the lock scanned once per creature): the playing creatures are read once per call
} as const;

describe('read budget: the lock of a stage that plays as it happens', () => {
  it('reads the playing creatures once for an Equip best of many creatures and once for one equip', async () => {
    await inGuild(
      async (env) => {
        const { metered, clock } = env;
        const world = await seedWorld(env, { combatV2: true });
        const { core, creatures } = world;
        clock.t = V2_WEEK.stage1 + 30_000;
        await core.alarm();
        const secrets = new Map<string, string>();
        secrets.set(
          userId(1),
          await core.createSession(GUILD_ID, { id: userId(1), displayName: 'Player 1' }),
        );
        const all = creatures[userId(1)] ?? [];
        const mine = all.slice(0, 3);
        // Six creatures that stand in no stage, then one that does: the lock checks every one before it refuses.
        const team = [...all.slice(3, 9), mine[0]];
        const refused = (path: string, body: unknown) =>
          metered.measure(() =>
            callAs(core, secrets, 1, path, { method: 'POST', body }).catch((e: unknown) => e),
          );
        const gear = (await callAs(core, secrets, 1, '/api/gear')) as { items?: { id: string }[] };
        const item = gear.items?.[0]?.id ?? 'x';
        const equip = await refused(`/api/gear/${item}/equip`, { creatureId: mine[0] });
        const best = await refused('/api/gear/equip-best', { creatureIds: team });
        expect(String(equip.result)).toContain('409');
        expect(String(best.result)).toContain('409');
        expectReadsUnder('equip while a stage plays', equip.reads, BUDGET_LOCK.equip);
        expectReadsUnder('equip best while a stage plays', best.reads, BUDGET_LOCK.equipBest);
      },
      { fresh: true },
    );
  }, 60_000);
});

describe('read budget: the dungeon on combat v2', () => {
  it('measures a v2 run: its start, a room, the camp, the other acts and the replay', async () => {
    const restore = scaleV2Foes(500, 500);
    try {
      await inGuild(
        async (env) => {
          const { metered, clock } = env;
          const world = await seedWorld(env, { combatV2: true });
          const { core, secrets, creatures } = world;
          const team = (creatures[userId(1)] ?? []).slice(0, 3);
          // Warm: the first call of the day pays one-off work (the day's map is drawn on the first look).
          clock.t += 6 * MINUTE;
          await callAs(core, secrets, 1, '/api/dungeon/today');
          clock.t += MINUTE;
          const measured: Record<string, ReadReport[]> = {};
          const day = await playV2Day(
            (method, path, body) => callAs(core, secrets, 1, path, { method, body }),
            team,
            'read-budget-dungeon-v2',
            async (label, run) => {
              const m = await metered.measure(run);
              (measured[label] ??= []).push(m.reads);
              return m.result;
            },
          );
          expect(day.acts, 'the run went through a room and the camp').toEqual(
            expect.arrayContaining(['room', 'camp']),
          );
          // The dearest call of each kind is the one the budget is for.
          const worst = (label: string): ReadReport =>
            [...(measured[label] ?? [])].sort((a, b) => b.total - a.total)[0] as ReadReport;
          for (const label of Object.keys(BUDGET_DUNGEON_V2) as (keyof typeof BUDGET_DUNGEON_V2)[])
            expectReadsUnder(`v2 dungeon ${label}`, worst(label), BUDGET_DUNGEON_V2[label]);
        },
        { fresh: true },
      );
    } finally {
      restore();
    }
  }, 60_000);
});

/** Budgets of the stage rewards held until the replay ends, rows read per call (the measured value is in the comment). */
const BUDGET_PAY = {
  held: 9, // measured 6: the whole check of a request (the unresolved finales' two queries and the held payouts' one) while a payout is held but not due: the index finds no row
  idle: 9, // measured 6: the same with nothing held (the table is empty: no row read)
  pay: 1150, // measured 768: paying one stage to 15 players with 45 fighting creatures (Essence and experience for each, the threshold scrap, the away lines, the stored summary)
} as const;

describe('read budget: stage rewards held until the replay ends', () => {
  it('measures a request with nothing due and the payout of a full party of 15 with three creatures each', async () => {
    await inGuild(
      async (env) => {
        const { metered, clock } = env;
        const world = await seedWorld(env, { combatV2: true });
        const { core } = world;
        clock.t = V2_WEEK.stage1 + 30_000;
        await core.alarm();
        const secrets = new Map<string, string>();
        secrets.set(
          userId(1),
          await core.createSession(GUILD_ID, { id: userId(1), displayName: 'Player 1' }),
        );
        const created = metered.sql
          .exec<{ created_at: number; summary: string }>(
            "SELECT created_at, summary FROM raid_results WHERE phase = 'stage1' LIMIT 1",
          )
          .one();
        const rounds = windowRoundsOf(
          JSON.parse(created.summary) as Parameters<typeof windowRoundsOf>[0],
        );
        const pending = () =>
          metered.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM raid_stage_pay').one().n;
        expect(pending()).toBe(1);
        // Held, not due: the check is one index read that finds nothing.
        clock.t = created.created_at + 1000;
        await callAs(core, secrets, 1, '/api/raid');
        const held = await metered.measure(() => Promise.resolve(core.raid.settleDueLive()));
        expect(pending()).toBe(1);
        // The first request after the end pays everyone.
        clock.t = created.created_at + rounds * RULES.raid.v2.liveRoundMs;
        const pay = await metered.measure(() => Promise.resolve(core.raid.settleDueLive()));
        expect(pending()).toBe(0);
        // Nothing left: the check again.
        const idle = await metered.measure(() => Promise.resolve(core.raid.settleDueLive()));
        expectReadsUnder('settle check while a payout is held', held.reads, BUDGET_PAY.held);
        expectReadsUnder('settle check, nothing held', idle.reads, BUDGET_PAY.idle);
        expectReadsUnder('the payout of a stage for 15 players', pay.reads, BUDGET_PAY.pay);
      },
      { fresh: true },
    );
  }, 60_000);
});
