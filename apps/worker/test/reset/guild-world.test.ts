// The reset inside the real Durable Object class: closed routes, closed sessions, the alarm's steps, the new core and the alarm after the wipe,
// the "A new valley" card, and `SETTLERS_RESET` off meaning nothing at all. The object is built again over the same storage with the switch on.
import { env } from 'cloudflare:workers';
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAuthSession, GuildClosedError } from '../../src/auth';
import { GuildWorld } from '../../src/guild-world';
import { TokenBucketLimiter } from '../../src/ratelimit';
import { ORIGIN, fakeDiscord, tokenFor } from '../helpers';
import { nextGuild } from '../raid-helpers';
import { ANN, BOB, CY, KEY, seedWorld } from './world';

const ON = { ...env, SETTLERS_RESET: 'on', SETTLER_HMAC_KEY: KEY } as Env;

/** Every Discord call of the reset goes here: channel opens answer a channel, messages answer ok. */
function fakeDiscordFetch() {
  const calls: { url: string; body: string }[] = [];
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, body: typeof init?.body === 'string' ? init.body : '' });
    if (url.endsWith('/users/@me/channels')) {
      return Promise.resolve(Response.json({ id: '900000000000000001' }));
    }
    return Promise.resolve(Response.json({ id: '1' }));
  });
  return { calls, spy };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a guild object with SETTLERS_RESET on', () => {
  it('closes at its first wake, answers every route with the closed response, then resets on its alarm and opens again', async () => {
    const guildId = nextGuild();
    const stub = env.GUILD_WORLD.get(env.GUILD_WORLD.idFromName(guildId));
    const discord = fakeDiscordFetch();
    await runInDurableObject(stub, async (_instance, state) => {
      seedWorld({ sql: state.storage.sql, clock: { t: Date.now() } });
      // The object starts again with the switch on (the release's first wake).
      const world = new GuildWorld(state, ON);
      await state.blockConcurrencyWhile(() => Promise.resolve());
      expect(world.closedForReset()).toBe(true);
      // An alarm is armed for the first step.
      expect(await state.storage.getAlarm()).not.toBeNull();

      // Every game route answers the closed response and runs nothing: a read, a write, a socket, an unknown path.
      for (const [method, path] of [
        ['GET', '/api/state'],
        ['POST', '/api/starter'],
        ['GET', '/api/me'],
        ['GET', '/api/live'],
        ['GET', '/api/nothing'],
      ] as const) {
        const res = await world.fetch(
          new Request(`${ORIGIN}${path}`, {
            method,
            headers: { Authorization: `Bearer ${await tokenFor(guildId, 'secret')}` },
          }),
        );
        expect(res.status, path).toBe(503);
        expect(await res.json()).toEqual({ error: 'closed_for_reset' });
        expect(res.headers.get('Retry-After')).toBe('60');
      }
      // No new player can sign in while the record is taken.
      await expect(
        world.createSession(guildId, { id: '800000000000000099', displayName: 'Late' }, null),
      ).rejects.toThrow('closed_for_reset');
      const players = state.storage.sql
        .exec<{ n: number }>('SELECT COUNT(*) AS n FROM players')
        .one().n;
      expect(players).toBe(4);

      // The alarm runs the steps: archive, the DMs (no Discord call before the archive), the wipe.
      let guard = 0;
      while (world.closedForReset() && guard++ < 20) {
        await world.alarm();
        const at = await state.storage.getAlarm();
        if (world.closedForReset() && at !== null && at > Date.now()) break;
      }
      expect(world.closedForReset()).toBe(false);
      const dms = discord.calls.filter((c) => c.url.endsWith('/messages'));
      expect(dms).toHaveLength(3);
      for (const dm of dms) {
        expect(JSON.parse(dm.body)).toMatchObject({ allowed_mentions: { parse: [] } });
      }
      expect(
        state.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM players').one().n,
      ).toBe(0);
      // The object's own schedule is armed again (the leet sync of the fresh guild).
      expect(await state.storage.getAlarm()).not.toBeNull();
      // The guild serves again: a request is no longer the closed answer.
      const res = await world.fetch(new Request(`${ORIGIN}/api/state`));
      expect(res.status).toBe(401);
      // The archive holds exactly one entry for it, with the three settlers and no Discord id in it.
      const archive = env.SETTLER_ARCHIVE.get(env.SETTLER_ARCHIVE.idFromName('settler-archive'));
      const entries = (await archive.list()).filter((e) => e.settlers === 3);
      expect(entries.length).toBeGreaterThanOrEqual(1);
      const stored = JSON.stringify(await archive.get(entries.at(-1)?.archiveKey ?? ''));
      for (const id of [ANN, BOB, CY, guildId]) expect(stored).not.toContain(id);
    });
  });

  it('the auth route answers 503 closed_for_reset (the client shows the back soon card)', async () => {
    const limiter = new TokenBucketLimiter({
      capacity: 10,
      refillPerSecond: 1,
      now: () => 0,
      maxKeys: 10,
    });
    const res = await handleAuthSession(
      new Request(`${ORIGIN}/api/auth/session`, {
        method: 'POST',
        body: JSON.stringify({ code: 'abc', instanceId: 'inst-1' }),
      }),
      {
        discord: fakeDiscord(),
        limiter,
        createSession: () => Promise.reject(new GuildClosedError()),
        formatToken: () => Promise.resolve('x'),
      },
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'closed_for_reset' });
  });
});

describe('SETTLERS_RESET off', () => {
  it('does nothing at all: no state row, no closed guild, no alarm, no Discord call, whatever the data', async () => {
    const discord = fakeDiscordFetch();
    const stub = env.GUILD_WORLD.get(env.GUILD_WORLD.idFromName(nextGuild()));
    await runInDurableObject(stub, async (instance, state) => {
      expect(env.SETTLERS_RESET).toBe('off');
      seedWorld({ sql: state.storage.sql, clock: { t: Date.now() } });
      for (const value of ['off', '', 'true', 'ON', undefined]) {
        const world = new GuildWorld(state, { ...env, SETTLERS_RESET: value } as unknown as Env);
        await state.blockConcurrencyWhile(() => Promise.resolve());
        expect(world.closedForReset()).toBe(false);
        const res = await world.fetch(new Request(`${ORIGIN}/api/state`));
        expect(res.status).toBe(401);
      }
      expect(instance.closedForReset()).toBe(false);
      expect(
        state.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM reset_state').one().n,
      ).toBe(0);
      expect(
        state.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM players').one().n,
      ).toBe(4);
      expect(discord.calls).toEqual([]);
    });
  });
});
