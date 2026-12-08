// The one-time "A new valley" card (src/reset/new-valley.ts): only on a guild that was reset, once per player, for a while after the wipe.
import { describe, expect, it } from 'vitest';
import { NEW_VALLEY_DAYS, NewValleyNotice } from '../../src/reset/new-valley';
import { runCore } from '../helpers';
import { nextGuild } from '../raid-helpers';

const DAY = 86_400_000;
const USER = '800000000000000001';

describe('the new valley notice', () => {
  it('is never pending on a guild that was not reset, and reads nothing there', async () => {
    await runCore(nextGuild(), (ctx) => {
      const reads = { n: 0 };
      const sql = new Proxy(ctx.sql, {
        get(target, prop, receiver) {
          if (prop === 'exec') reads.n += 1;
          return Reflect.get(target, prop, receiver) as unknown;
        },
      });
      const notice = new NewValleyNotice(
        sql,
        () => null,
        () => ctx.clock.t,
      );
      expect(notice.pending(USER)).toBe(false);
      notice.dismiss(USER);
      expect(reads.n).toBe(0);
      expect(ctx.sql.exec('SELECT 1 FROM new_valley_seen').toArray()).toEqual([]);
    });
  });

  it('is pending after a wipe until the player dismisses it, once per player, and ends 14 days later', async () => {
    await runCore(nextGuild(), (ctx) => {
      const wipedAt = ctx.clock.t;
      const notice = new NewValleyNotice(
        ctx.sql,
        () => wipedAt,
        () => ctx.clock.t,
      );
      expect(notice.pending(USER)).toBe(true);
      expect(notice.pending('800000000000000002')).toBe(true);
      notice.dismiss(USER);
      notice.dismiss(USER);
      expect(notice.pending(USER)).toBe(false);
      expect(notice.pending('800000000000000002')).toBe(true);
      // A restarted object (a new notice over the same table) still knows.
      const again = new NewValleyNotice(
        ctx.sql,
        () => wipedAt,
        () => ctx.clock.t,
      );
      expect(again.pending(USER)).toBe(false);
      // The card is for the people who knew the old valley: it ends.
      ctx.clock.t += (NEW_VALLEY_DAYS + 1) * DAY;
      expect(again.pending('800000000000000002')).toBe(false);
    });
  });

  it('shows in the state and is dismissed over the API, strictly', async () => {
    await runCore(
      nextGuild(),
      async (ctx) => {
        const secret = await ctx.core.createSession(ctx.guildId, { id: USER, displayName: 'Ann' });
        const open = async (): Promise<Record<string, unknown>> =>
          (await ctx.request(secret, '/api/state')).json<Record<string, unknown>>();
        expect((await open())['newValley']).toBe(true);
        expect(
          (await ctx.request(secret, '/api/new-valley/dismiss', 'POST', { x: 1 })).status,
        ).toBe(400);
        const ok = await ctx.request(secret, '/api/new-valley/dismiss', 'POST', {});
        expect(ok.status).toBe(200);
        expect(
          Object.hasOwn((await ok.json<{ state: Record<string, unknown> }>()).state, 'newValley'),
        ).toBe(false);
        expect(Object.hasOwn(await open(), 'newValley')).toBe(false);
      },
      (clock, state) => ({
        newValley: new NewValleyNotice(
          state.storage.sql,
          () => clock.t,
          () => clock.t,
        ),
      }),
    );
  });
});
