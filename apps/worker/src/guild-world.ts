import { DurableObject } from 'cloudflare:workers';
import { createGuildApi } from './discord';
import { createPostSender, publicOrigin } from './discord-posts';
import { createDmSender } from './dm-send';
import { createLoungeClient } from './lounge-discord';
import { LIVE_PATH, FINALE_LIVE_PATH, RAID_LIVE_PATH } from './live-socket';
import { LiveHub } from './live-hub';
import type { DailyRow } from './analytics-rollup';
import { GuildCore, type SessionUser } from './guild-core';
import { DIRECTORY_NAME } from './guild-directory';
import { LEET_BACKFILL_DAYS, createLeetSourceFromEnv } from './leet';
import { valleySystemsOn } from './valley-flag';
import { errorResponse } from './http';
import { DEFAULT_GUILD_TIMEZONE, isValidTimeZone } from './time';
import { NewValleyNotice } from './reset/new-valley';
import { SETTLER_ARCHIVE_NAME } from './reset/settler-archive';
import { CLOSED_ERROR, ResetTrigger } from './reset/trigger';

/**
 * One Durable Object per Discord guild (`idFromName(guildId)`). Holds that guild's state in its
 * SQLite database. `fetch` serves authenticated API routes forwarded by the Worker; session
 * creation is an RPC method, callable only from Worker code with the binding, never over HTTP.
 */
export class GuildWorld extends DurableObject<Env> {
  private core: GuildCore;
  /** The one-time reset (`SETTLERS_RESET` on): while it works the guild is closed. Null with the switch off: the reset does nothing at all. */
  private reset: ResetTrigger | null = null;
  private readonly newValley: NewValleyNotice;
  /** The live sockets (Hibernation API) and their three pushes; `LOUNGE_LIVE`, `FINALE_LIVE` and `RAID_LIVE` turn them on. */
  readonly live: LiveHub;
  /** The UTC day this object last told the directory about its guild. */
  private directoryDay: string | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.live = new LiveHub({
      sockets: {
        ctx,
        enabled: {
          lounge: env.LOUNGE_LIVE === 'on',
          finale: env.FINALE_LIVE === 'on',
          raid: env.RAID_LIVE === 'on',
        },
        clientSecret: env.DISCORD_CLIENT_SECRET,
        guildId: () => ctx.id.name ?? '',
        now: Date.now,
      },
      residentOf: (userId) => this.core.collection.lounge.room([userId])[0] ?? null,
      snapshotFor: (userId, week, party) => this.core.finaleSnapshotFor(userId, week, party),
      nextChangeAt: (week, party) => this.core.finaleNextChangeAt(week, party),
    });
    this.newValley = new NewValleyNotice(
      ctx.storage.sql,
      () => this.reset?.wipedAt ?? null,
      Date.now,
    );
    this.core = this.makeCore();
    void ctx.blockConcurrencyWhile(async () => {
      this.core.migrate();
      await this.startReset();
    });
  }

  /** Builds the game core. The reset builds a fresh one after a wipe, so nothing cached survives it. */
  private makeCore(): GuildCore {
    return new GuildCore(this.ctx.storage, Date.now, {
      guildId: () => this.ctx.id.name,
      raidPractice: this.env.RAID_PRACTICE === 'on',
      devTools: this.env.DEV_TOOLS === 'on',
      combatV2: this.env.COMBAT_V2 === 'on',
      valleySystems: valleySystemsOn(this.env),
      newValley: this.newValley,
      housing: this.env.HOUSING === 'on',
      // CI sets VERSION to the commit; "dev" (local) keeps the start-up passes on every start.
      ...(this.env.VERSION !== 'dev' && this.env.VERSION !== '' ? { build: this.env.VERSION } : {}),
      live: this.live,
      analyticsSecret: this.env.DISCORD_CLIENT_SECRET,
      guildApi: createGuildApi({
        botToken: this.env.DISCORD_BOT_TOKEN,
        fetch: (input, init) => fetch(input, init),
      }),
      postSender: createPostSender({
        botToken: this.env.DISCORD_BOT_TOKEN,
        origin: publicOrigin(this.env.ENVIRONMENT),
        fetch: (input, init) => fetch(input, init),
      }),
      dmSender: createDmSender({
        botToken: this.env.DISCORD_BOT_TOKEN,
        fetch: (input, init) => fetch(input, init),
      }),
      lounge: createLoungeClient({
        botToken: this.env.DISCORD_BOT_TOKEN,
        clientId: this.env.DISCORD_CLIENT_ID,
        clientSecret: this.env.DISCORD_CLIENT_SECRET,
        fetch: (input, init) => fetch(input, init),
      }),
      createLeetSource: (knownPlayers) =>
        createLeetSourceFromEnv(this.env, {
          now: Date.now,
          knownPlayers,
          backfillDays: LEET_BACKFILL_DAYS,
          fetch: (input, init) => fetch(input, init),
        }),
    });
  }

  /**
   * Starts the one-time reset when `SETTLERS_RESET` is "on" (any other value: nothing here runs, nothing is read). The state is loaded
   * once, here; while the guild is closed the alarm is armed for the next step.
   */
  private async startReset(): Promise<void> {
    if (this.env.SETTLERS_RESET !== 'on') return;
    const trigger = new ResetTrigger({
      storage: this.ctx.storage,
      archive: {
        put: (key, record) =>
          this.env.SETTLER_ARCHIVE.get(
            this.env.SETTLER_ARCHIVE.idFromName(SETTLER_ARCHIVE_NAME),
          ).put(key, record),
      },
      dmSender: createDmSender({
        botToken: this.env.DISCORD_BOT_TOKEN,
        fetch: (input, init) => fetch(input, init),
      }),
      hmacKey: this.env.SETTLER_HMAC_KEY,
      // What `createLeetSourceFromEnv` stores as the source's kind: "http" for the http source, else "mock".
      leetSource: this.env.LEET_SOURCE === 'http' ? 'http' : 'mock',
      timezone: () => this.storedTimezone(),
      now: Date.now,
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      setAlarm: (at) => this.ctx.storage.setAlarm(at),
      afterWipe: () => {
        // Nothing the old core cached survives: a new one starts on the rebuilt store, like a fresh object.
        this.core = this.makeCore();
        this.core.migrate();
      },
      logBlocked: (kind) => {
        console.error('settlers reset blocked', kind);
      },
    });
    trigger.init();
    this.reset = trigger;
    await trigger.arm();
  }

  /** The guild's timezone for the record's days (the same default and check as the core's). */
  private storedTimezone(): string {
    const row = this.ctx.storage.sql
      .exec<{ timezone: string }>('SELECT timezone FROM guild_meta WHERE id = 1')
      .toArray()[0];
    return row !== undefined && isValidTimeZone(row.timezone)
      ? row.timezone
      : DEFAULT_GUILD_TIMEZONE;
  }

  /** True while the guild is closed for the reset (in memory: no read). The Worker asks before it makes a session. */
  closedForReset(): boolean {
    return this.reset?.closed === true;
  }

  async createSession(
    guildId: string,
    user: SessionUser,
    channelId: string | null,
    instanceId: string | null = null,
  ): Promise<string> {
    // A closed guild takes no new player: the record and the wipe must agree on who the settlers are.
    if (this.reset?.closed === true) throw new Error(CLOSED_ERROR);
    const secret = await this.core.createSession(guildId, user, channelId, instanceId);
    this.noteInDirectory(guildId);
    return secret;
  }

  /**
   * The analytics rollup rows of a range of game days, and of an optional compare range, for the
   * ops report (RPC only, counts only).
   */
  analyticsDaily(
    from: string,
    to: string,
    compare: { from: string; to: string } | null = null,
  ): { current: DailyRow[]; previous: DailyRow[] | null } {
    return this.core.analyticsDaily(from, to, compare);
  }

  /**
   * Tells the guild directory this guild exists, at most once a day per object. Best effort: it is
   * not awaited, and a failure is logged (error type only) and retried by a later login; it can
   * never delay or fail a login.
   */
  private noteInDirectory(guildId: string): void {
    const day = new Date().toISOString().slice(0, 10);
    if (this.directoryDay === day) return;
    this.directoryDay = day;
    try {
      const directory = this.env.GUILD_DIRECTORY.get(
        this.env.GUILD_DIRECTORY.idFromName(DIRECTORY_NAME),
      );
      this.ctx.waitUntil(
        Promise.resolve(directory.note(guildId, day)).catch((err: unknown) => {
          this.directoryDay = null;
          console.error('directory note failed', err instanceof Error ? err.name : 'unknown');
        }),
      );
    } catch (err) {
      this.directoryDay = null;
      console.error('directory note failed', err instanceof Error ? err.name : 'unknown');
    }
  }

  override async fetch(request: Request): Promise<Response> {
    // Closed for the reset: no game read or write runs, not even the sockets. The client shows the "back soon" card.
    if (this.reset?.closed === true) {
      return errorResponse(CLOSED_ERROR, 503, { 'Retry-After': '60' });
    }
    // The socket upgrades have no Authorization header: they carry a one-time ticket (live-ticket.ts).
    const { pathname } = new URL(request.url);
    if (pathname === LIVE_PATH || pathname === RAID_LIVE_PATH) {
      return this.counted(() => this.live.upgrade(request));
    }
    if (pathname === FINALE_LIVE_PATH) {
      return this.counted(async () => {
        const res = await this.live.upgrade(request);
        // A finale socket needs the alarm at the next round start (the lounge's never touches it).
        if (res.status === 101) await this.core.ensureAlarm();
        return res;
      });
    }
    return this.core.handle(request);
  }

  /** Runs socket work and adds the rows it read to the `socket` source of the day's counter (`read-meter.ts`). */
  private counted<T>(work: () => T): T {
    try {
      const result = work();
      if (result instanceof Promise) {
        return result.finally(() => {
          this.core.flushSocketReads();
        }) as T;
      }
      this.core.flushSocketReads();
      return result;
    } catch (err) {
      this.core.flushSocketReads();
      throw err;
    }
  }

  // The Hibernation API's handlers: the runtime calls them even after the object slept.
  override webSocketMessage(ws: WebSocket): void {
    if (this.reset?.closed === true) return;
    this.counted(() => {
      this.live.webSocketMessage(ws);
    });
  }

  override webSocketClose(ws: WebSocket, code: number): void {
    this.counted(() => {
      this.live.webSocketClose(ws, code);
    });
  }

  override webSocketError(ws: WebSocket): void {
    this.counted(() => {
      this.live.webSocketError(ws);
    });
  }

  override async alarm(): Promise<void> {
    if (this.reset?.closed === true) {
      // Only the reset's step runs while the guild is closed (it arms its own next alarm). After the wipe the new core arms the game's.
      if ((await this.reset.step()) === 'done') await this.core.ensureAlarm();
      return;
    }
    return this.core.alarm();
  }
}
