// The reset's trigger (src/reset/trigger.ts): archive, goodbye DMs, wipe, marker. A restart is a new `ResetTrigger` over the same storage.
import { describe, expect, it } from 'vitest';
import type { DmSender, OpenOutcome } from '../../src/dm-send';
import type { SendOutcome } from '../../src/discord-posts';
import {
  BLOCKED_BACKOFF_MS,
  DM_BATCH,
  RESET_CAP_MS,
  ResetTrigger,
  type BlockedKind,
  type ResetDeps,
} from '../../src/reset/trigger';
import { runCore, type CoreContext } from '../helpers';
import { nextGuild } from '../raid-helpers';
import { ANN, BOB, BOT, CY, DAY, KEY, seedWorld } from './world';

const HOUR = 3_600_000;

interface Sent {
  userId: string;
  body: { embeds: { title: string }[]; allowed_mentions: { parse: string[] } };
}

/** What each fake answers; a test changes these between steps. */
interface Behaviour {
  /** The archive's answer to `put` (`throw` rejects). */
  archive: 'ok' | 'throw' | 'bad_receipt';
  /** Per user, what opening the channel and sending answer. Absent: sent. */
  dm: Record<string, 'ok' | 'closed' | 'retry' | 'crash'>;
}

function harness(
  ctx: CoreContext,
  over: Partial<Pick<ResetDeps, 'hmacKey'>> = {},
  state?: {
    behaviour: Behaviour;
    stored: Map<string, string>;
    puts: { key: string; json: string }[];
    sent: Sent[];
    logs: BlockedKind[];
    alarm: { at: number | null };
    wipes: { n: number; crash?: boolean };
  },
) {
  const shared = state ?? {
    behaviour: { archive: 'ok', dm: {} },
    stored: new Map<string, string>(),
    puts: [] as { key: string; json: string }[],
    sent: [] as Sent[],
    logs: [] as BlockedKind[],
    alarm: { at: null as number | null },
    wipes: { n: 0 },
  };
  const channels = new Map<string, string>();
  const dmSender: DmSender = {
    openChannel(userId): Promise<OpenOutcome> {
      const mode = shared.behaviour.dm[userId] ?? 'ok';
      if (mode === 'crash') return Promise.reject(new Error('the object stopped'));
      if (mode === 'closed') return Promise.resolve({ kind: 'failed', error: 'forbidden' });
      if (mode === 'retry') {
        return Promise.resolve({ kind: 'retry', error: 'rate_limited', afterMs: 60_000 });
      }
      const channelId = `9${String(channels.size).padStart(17, '0')}`;
      channels.set(channelId, userId);
      return Promise.resolve({ kind: 'ok', channelId });
    },
    send(channelId, content): Promise<SendOutcome> {
      const userId = channels.get(channelId) ?? '';
      shared.sent.push({ userId, body: JSON.parse(content) as Sent['body'] });
      return Promise.resolve({ kind: 'sent' });
    },
  };
  const deps: ResetDeps = {
    storage: ctx.storage,
    archive: {
      put(key, record) {
        const json = JSON.stringify(record);
        shared.puts.push({ key, json });
        if (shared.behaviour.archive === 'throw') return Promise.reject(new Error('archive down'));
        const stored = shared.stored.get(key);
        if (stored !== undefined && stored !== json) {
          return Promise.reject(new Error('archive_key_conflict'));
        }
        shared.stored.set(key, json);
        const rec = record as { settlers: { creatures: unknown[] }[] };
        return Promise.resolve({
          archiveKey: shared.behaviour.archive === 'bad_receipt' ? 'someone-else' : key,
          digest: 'a'.repeat(64),
          settlers: rec.settlers.length,
          creatures: rec.settlers.reduce((n, s) => n + s.creatures.length, 0),
          storedAt: ctx.clock.t,
        });
      },
    },
    dmSender,
    hmacKey: 'hmacKey' in over ? over.hmacKey : KEY,
    leetSource: 'mock',
    timezone: () => 'Europe/Helsinki',
    now: () => ctx.clock.t,
    sleep: () => Promise.resolve(),
    setAlarm: (at) => {
      shared.alarm.at = at;
      return Promise.resolve();
    },
    afterWipe: () => {
      shared.wipes.n += 1;
      if (shared.wipes.crash === true) throw new Error('the object stopped');
      // What the object does: a new core starts on the rebuilt store.
      ctx.core.migrate();
    },
    logBlocked: (kind) => {
      shared.logs.push(kind);
    },
  };
  const trigger = new ResetTrigger(deps);
  trigger.init();
  return { trigger, shared, again: () => harness(ctx, over, shared) };
}

const n = (ctx: Pick<CoreContext, 'sql'>, table: string): number =>
  ctx.sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`).one().n;
const phase = (ctx: Pick<CoreContext, 'sql'>): string | undefined =>
  ctx.sql.exec<{ phase: string }>('SELECT phase FROM reset_state').toArray()[0]?.phase;

/** Steps until the guild is open again or `max` steps passed, moving the clock to each armed alarm. */
async function runToEnd(
  ctx: CoreContext,
  h: ReturnType<typeof harness>,
  max = 40,
): Promise<'working' | 'done'> {
  let result: 'working' | 'done' = 'working';
  for (let i = 0; i < max && result === 'working'; i++) {
    result = await h.trigger.step();
    const at = h.shared.alarm.at;
    if (result === 'working' && at !== null && at > ctx.clock.t) ctx.clock.t = at;
  }
  return result;
}

describe('a guild with no real player', () => {
  it('is marked done at once: nothing archived, sent or wiped, and the guild is never closed', async () => {
    await runCore(nextGuild(), (ctx) => {
      // Only a simulated player (the staging dev tools make them).
      ctx.sql.exec(
        "INSERT INTO players (user_id, display_name, created_at, last_seen_at) VALUES ('dev-guest-0', 'Bot', 1, 1)",
      );
      const h = harness(ctx);
      expect(h.trigger.closed).toBe(false);
      expect(h.trigger.wipedAt).toBeNull();
      expect(phase(ctx)).toBe('done');
      expect(h.shared.puts).toEqual([]);
      expect(h.shared.sent).toEqual([]);
      // The simulated data stays: it is test data on a server nobody plays.
      expect(n(ctx, 'players')).toBe(1);
      // A second wake reads the marker and does nothing.
      const second = h.again();
      expect(second.trigger.closed).toBe(false);
    });
  });

  it('is marked done at once when there are no players at all (a new server)', async () => {
    await runCore(nextGuild(), (ctx) => {
      const h = harness(ctx);
      expect(h.trigger.closed).toBe(false);
      expect(phase(ctx)).toBe('done');
      expect(h.shared.puts).toEqual([]);
    });
  });
});

describe('a guild with settlers', () => {
  it('is closed from its first wake, then archives, sends one DM each, wipes and marks itself done', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const before = ctx.clock.t;
      const h = harness(ctx);
      expect(h.trigger.closed).toBe(true);
      expect(phase(ctx)).toBe('closed');
      await h.trigger.arm();
      expect(h.shared.alarm.at).toBe(before);

      expect(await runToEnd(ctx, h)).toBe('done');

      // One archive entry, put once, under the key in the record.
      expect(h.shared.puts).toHaveLength(1);
      const record = JSON.parse(h.shared.puts[0]?.json ?? '{}') as {
        archiveKey: string;
        settlers: unknown[];
        switchDay: string;
      };
      expect(h.shared.puts[0]?.key).toBe(record.archiveKey);
      expect(record.settlers).toHaveLength(3);
      // One DM per settler: the three real players, never the bot, each exactly once.
      expect(h.shared.sent.map((s) => s.userId).sort()).toEqual([ANN, BOB, CY].sort());
      expect(h.shared.sent.some((s) => s.userId === BOT)).toBe(false);
      for (const s of h.shared.sent) {
        expect(s.body.embeds[0]?.title).toBe('You were one of the first settlers');
        expect(s.body.allowed_mentions).toEqual({ parse: [] });
      }
      // Wiped: no player, no creature; the marker is done and holds no record. The core started again once.
      expect(n(ctx, 'players')).toBe(0);
      expect(n(ctx, 'creatures')).toBe(0);
      expect(h.shared.wipes.n).toBe(1);
      expect(h.trigger.closed).toBe(false);
      expect(h.trigger.wipedAt).not.toBeNull();
      const row = ctx.sql
        .exec<Record<string, SqlStorageValue>>(
          'SELECT phase, wiped, record_json, receipt_json, archive_key FROM reset_state',
        )
        .one();
      expect(row).toMatchObject({
        phase: 'done',
        wiped: 1,
        record_json: null,
        receipt_json: null,
        archive_key: record.archiveKey,
      });
      // Leet payouts start from the switch day.
      expect(
        ctx.sql.exec<{ since_date: string }>('SELECT since_date FROM leet_sync').one().since_date,
      ).toBe(record.switchDay);
    });
  });

  it('keeps the marker through a restart: a second wake does nothing (no archive, no DM, no wipe)', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      expect(await runToEnd(ctx, h)).toBe('done');
      const puts = h.shared.puts.length;
      const sent = h.shared.sent.length;
      // The object restarts: a new trigger reads the marker.
      const second = h.again();
      expect(second.trigger.closed).toBe(false);
      expect(second.trigger.wipedAt).not.toBeNull();
      expect(await second.trigger.step()).toBe('done');
      // Even when a player of the new valley has arrived since, nothing is archived or wiped again.
      ctx.sql.exec(
        "INSERT INTO players (user_id, display_name, created_at, last_seen_at) VALUES ('800000000000000009', 'New', 1, 1)",
      );
      const third = h.again();
      expect(third.trigger.closed).toBe(false);
      expect(await third.trigger.step()).toBe('done');
      expect(h.shared.puts).toHaveLength(puts);
      expect(h.shared.sent).toHaveLength(sent);
      expect(h.shared.wipes.n).toBe(1);
      expect(n(ctx, 'players')).toBe(1);
    });
  });

  it('sends the goodbye also to a player with reminder DMs off, and skips a closed DM without blocking the wipe', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      // Ann has every reminder off (no row), Bob turned the trip reminder on: both get the goodbye. Cy's DMs are closed.
      ctx.sql.exec('INSERT INTO dm_prefs (user_id, trip_on_at) VALUES (?, 1)', BOB);
      const h = harness(ctx);
      h.shared.behaviour.dm[CY] = 'closed';
      expect(await runToEnd(ctx, h)).toBe('done');
      expect(h.shared.sent.map((s) => s.userId).sort()).toEqual([ANN, BOB].sort());
      expect(n(ctx, 'players')).toBe(0);
    });
  });
});

describe('the archive comes first', () => {
  it('a failed archive write never wipes, even after the 24 hours; it retries with backoff and logs once', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      h.shared.behaviour.archive = 'throw';
      const start = ctx.clock.t;
      expect(await h.trigger.step()).toBe('working');
      expect(h.shared.puts).toHaveLength(1);
      expect(h.shared.logs).toEqual(['archive']);
      expect(h.shared.alarm.at).toBe(start + (BLOCKED_BACKOFF_MS[0] ?? 0));
      // Woken early: no second try before the backoff is over.
      expect(await h.trigger.step()).toBe('working');
      expect(h.shared.puts).toHaveLength(1);
      // Day after day it keeps trying, stays closed, logs once, and nothing is deleted.
      for (let i = 0; i < 8; i++) {
        ctx.clock.t += 4 * HOUR;
        expect(await h.trigger.step()).toBe('working');
      }
      expect(ctx.clock.t - start).toBeGreaterThan(RESET_CAP_MS);
      expect(h.shared.puts.length).toBeGreaterThan(5);
      expect(h.shared.logs).toEqual(['archive']);
      expect(h.shared.sent).toEqual([]);
      expect(h.shared.wipes.n).toBe(0);
      expect(h.trigger.closed).toBe(true);
      expect(n(ctx, 'players')).toBe(4);
      expect(n(ctx, 'creatures')).toBeGreaterThan(5);
      // Every try put the very same record under the same key.
      expect(new Set(h.shared.puts.map((p) => p.json)).size).toBe(1);
      // The archive comes back: the reset completes, with one archive entry.
      h.shared.behaviour.archive = 'ok';
      ctx.clock.t += 3 * HOUR;
      expect(await runToEnd(ctx, h)).toBe('done');
      expect(h.shared.stored.size).toBe(1);
      // The outage was longer than the cap, and still every goodbye went: the 24 hours run from the archive, not from the start.
      expect(h.shared.sent.map((s) => s.userId).sort()).toEqual([ANN, BOB, CY].sort());
    });
  });

  it('crash after the wipe committed and before the object started again: the next wake is done, wipes nothing, sends nothing', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      h.shared.wipes.crash = true;
      await runToEnd(ctx, h, 6);
      // The wipe committed with its marker (one transaction).
      expect(h.shared.wipes.n).toBe(1);
      expect(n(ctx, 'players')).toBe(0);
      expect(phase(ctx)).toBe('done');
      const sent = h.shared.sent.length;
      expect(sent).toBe(3);
      // The next wake: done, open, nothing again. (A fresh object runs migrate() at start, which is all afterWipe does.)
      h.shared.wipes.crash = false;
      const next = h.again();
      expect(next.trigger.closed).toBe(false);
      expect(await next.trigger.step()).toBe('done');
      ctx.core.migrate();
      expect(h.shared.wipes.n).toBe(1);
      expect(h.shared.sent).toHaveLength(sent);
      expect(h.shared.puts).toHaveLength(1);
    });
  });

  it('a receipt for another key counts as a failed write: no wipe', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      h.shared.behaviour.archive = 'bad_receipt';
      ctx.clock.t += 2 * DAY;
      expect(await h.trigger.step()).toBe('working');
      expect(h.shared.logs).toEqual(['receipt']);
      expect(h.shared.wipes.n).toBe(0);
      expect(n(ctx, 'players')).toBe(4);
    });
  });

  for (const [label, hmacKey] of [
    ['a missing key', undefined],
    ['an empty key', ''],
    ['a key shorter than 16 characters', 'short-key-15-chr'.slice(0, 15)],
  ] as const) {
    it(`${label} never wipes: nothing is archived or sent, the guild stays closed, one config log`, async () => {
      await runCore(nextGuild(), async (ctx) => {
        seedWorld(ctx);
        const h = harness(ctx, { hmacKey });
        for (let i = 0; i < 6; i++) {
          expect(await h.trigger.step()).toBe('working');
          ctx.clock.t += 6 * HOUR;
        }
        expect(h.shared.logs).toEqual(['config']);
        expect(h.shared.puts).toEqual([]);
        expect(h.shared.sent).toEqual([]);
        expect(h.shared.wipes.n).toBe(0);
        expect(h.trigger.closed).toBe(true);
        expect(n(ctx, 'players')).toBe(4);
      });
    });
  }
});

describe('a crash and a restart', () => {
  it('after the archive and before the DMs it resumes: no second archive entry, every DM goes once', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      // The first DM step stops the object (an exception it does not expect).
      h.shared.behaviour.dm[ANN] = 'crash';
      expect(await h.trigger.step()).toBe('working');
      expect(phase(ctx)).toBe('archived');
      expect(h.shared.puts).toHaveLength(1);
      expect(h.shared.sent).toEqual([]);
      // A new object: the same storage, a new trigger.
      h.shared.behaviour.dm[ANN] = 'ok';
      const second = h.again();
      expect(second.trigger.closed).toBe(true);
      ctx.clock.t += HOUR;
      expect(await runToEnd(ctx, second)).toBe('done');
      expect(h.shared.puts).toHaveLength(1);
      expect(h.shared.stored.size).toBe(1);
      expect(h.shared.sent.map((s) => s.userId).sort()).toEqual([ANN, BOB, CY].sort());
      expect(n(ctx, 'players')).toBe(0);
    });
  });

  it('before the archive answered: the retry puts the very same record, so the archive keeps one entry', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      h.shared.behaviour.archive = 'throw';
      await h.trigger.step();
      const first = h.shared.puts[0];
      h.shared.behaviour.archive = 'ok';
      const second = h.again();
      ctx.clock.t += HOUR;
      expect(await runToEnd(ctx, second)).toBe('done');
      expect(h.shared.puts.at(-1)).toEqual(first);
      expect(h.shared.stored.size).toBe(1);
    });
  });

  it('in the middle of the DMs it never sends to the same player twice', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      // Ann's goodbye goes, then the object stops at Bob's.
      h.shared.behaviour.dm[BOB] = 'crash';
      expect(await h.trigger.step()).toBe('working');
      expect(h.shared.sent.map((s) => s.userId)).toEqual([ANN]);
      h.shared.behaviour.dm[BOB] = 'ok';
      const second = h.again();
      ctx.clock.t += HOUR;
      expect(await runToEnd(ctx, second)).toBe('done');
      const counts = new Map<string, number>();
      for (const s of h.shared.sent) counts.set(s.userId, (counts.get(s.userId) ?? 0) + 1);
      expect([...counts.entries()].sort()).toEqual([
        [ANN, 1],
        [BOB, 1],
        [CY, 1],
      ]);
    });
  });
});

describe('the 24 hour cap', () => {
  it('wipes with DMs still unsent once 24 hours have passed since the archive stored the record', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx);
      // Discord answers "try later" for Bob and Cy all day; Ann's goodbye goes.
      h.shared.behaviour.dm[BOB] = 'retry';
      h.shared.behaviour.dm[CY] = 'retry';
      expect(await h.trigger.step()).toBe('working');
      expect(h.shared.sent.map((s) => s.userId)).toEqual([ANN]);
      expect(n(ctx, 'players')).toBe(4);
      // Just under the cap: still closed, nothing wiped.
      ctx.clock.t += RESET_CAP_MS - HOUR;
      expect(await h.trigger.step()).toBe('working');
      expect(n(ctx, 'players')).toBe(4);
      // Past it: the wipe goes ahead, with Bob's and Cy's goodbyes never sent.
      ctx.clock.t += 2 * HOUR;
      expect(await h.trigger.step()).toBe('done');
      expect(n(ctx, 'players')).toBe(0);
      expect(h.shared.sent.map((s) => s.userId)).toEqual([ANN]);
      expect(h.shared.wipes.n).toBe(1);
      expect(phase(ctx)).toBe('done');
    });
  });

  it('does not wipe at 24 hours without a stored archive record (a failing archive beats the cap)', async () => {
    // Covered above ("a failed archive write never wipes, even after the 24 hours"); this one is the missing key at the cap.
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      const h = harness(ctx, { hmacKey: undefined });
      ctx.clock.t += RESET_CAP_MS + HOUR;
      expect(await h.trigger.step()).toBe('working');
      expect(n(ctx, 'players')).toBe(4);
    });
  });
});

describe('pacing', () => {
  it('handles at most one batch of settlers per alarm and comes back for the rest', async () => {
    await runCore(nextGuild(), async (ctx) => {
      seedWorld(ctx);
      // More settlers than one batch.
      for (let i = 0; i < DM_BATCH + 2; i++) {
        ctx.sql.exec(
          'INSERT INTO players (user_id, display_name, created_at, last_seen_at) VALUES (?, ?, 1, 1)',
          `81000000000000${String(1000 + i)}`,
          `Extra ${String(i)}`,
        );
      }
      const h = harness(ctx);
      expect(await h.trigger.step()).toBe('working');
      expect(h.shared.sent).toHaveLength(DM_BATCH);
      expect(h.shared.alarm.at).toBeGreaterThan(ctx.clock.t);
      expect(n(ctx, 'players')).toBe(4 + DM_BATCH + 2);
      expect(await runToEnd(ctx, h)).toBe('done');
      expect(h.shared.sent).toHaveLength(3 + DM_BATCH + 2);
    });
  });
});
